const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { generateCards, SYMBOLS } = require('./cards');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const rooms = new Map();

function createRoom(roomId, settings = {}) {
  const cards = generateCards(25);
  const grid = [];
  const owners = []; // owners[r][c] = playerId | null
  for (let r = 0; r < 5; r++) {
    grid.push(cards.slice(r * 5, r * 5 + 5));
    owners.push([null, null, null, null, null]);
  }

  return {
    id: roomId,
    players: [],
    grid,
    owners,
    totalCards: 25,
    scores: {},
    started: false,
    finished: false,
    allowSteal: settings.allowSteal || false,
    winner: null
  };
}

function findCommonSymbol(card1, card2) {
  for (const s of card1) {
    if (card2.includes(s)) return s;
  }
  return null;
}

function countScores(room) {
  const scores = {};
  for (const p of room.players) {
    scores[p.id] = 0;
  }
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const owner = room.owners[r][c];
      if (owner) {
        scores[owner] = (scores[owner] || 0) + 1;
      }
    }
  }
  room.scores = scores;
  return scores;
}

function checkWinner(room) {
  const scores = countScores(room);
  const playerIds = room.players.map(p => p.id);

  // Primo a 13 (senza furto) o 15 (con furto) vince
  const target = room.allowSteal ? 15 : 13;
  for (const pid of playerIds) {
    if (scores[pid] >= target) {
      room.finished = true;
      room.winner = pid;
      return true;
    }
  }
  return false;
}

function getAvailableRooms() {
  const list = [];
  for (const [id, room] of rooms) {
    if (room.players.length === 1 && !room.started) {
      list.push({
        id,
        host: room.players[0].name,
        allowSteal: room.allowSteal
      });
    }
  }
  return list;
}

// Notifica tutti nella lobby quando cambiano le stanze
function broadcastRoomList() {
  io.emit('roomList', getAvailableRooms());
}

io.on('connection', (socket) => {
  console.log('Connesso:', socket.id);
  let currentRoom = null;

  // Appena si connette, manda la lista stanze
  socket.emit('roomList', getAvailableRooms());

  socket.on('getRooms', () => {
    socket.emit('roomList', getAvailableRooms());
  });

  socket.on('createRoom', ({ playerName, allowSteal }) => {
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    const room = createRoom(roomId, { allowSteal });
    room.players.push({ id: socket.id, name: playerName, color: '#3b82f6' });
    room.scores[socket.id] = 0;
    rooms.set(roomId, room);
    currentRoom = roomId;
    socket.join(roomId);
    socket.emit('roomCreated', { roomId, playerId: socket.id });
    socket.emit('waitingForPlayer');
    broadcastRoomList();
  });

  socket.on('joinRoom', ({ roomId, playerName }) => {
    roomId = roomId.toUpperCase();
    const room = rooms.get(roomId);
    if (!room) {
      socket.emit('error', { message: 'Stanza non trovata!' });
      return;
    }
    if (room.players.length >= 2) {
      socket.emit('error', { message: 'Stanza piena!' });
      return;
    }

    room.players.push({ id: socket.id, name: playerName, color: '#ef4444' });
    room.scores[socket.id] = 0;
    currentRoom = roomId;
    socket.join(roomId);

    room.started = true;
    broadcastRoomList();

    const gameState = {
      grid: room.grid,
      owners: room.owners,
      players: room.players,
      scores: room.scores,
      allowSteal: room.allowSteal,
      totalCards: room.totalCards
    };

    io.to(roomId).emit('gameStart', gameState);
  });

  socket.on('claimCards', ({ r1, c1, r2, c2, symbol }) => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room || !room.started || room.finished) return;

    // Verifica adiacenza
    const dr = Math.abs(r1 - r2);
    const dc = Math.abs(c1 - c2);
    if (!((dr === 1 && dc === 0) || (dr === 0 && dc === 1))) {
      socket.emit('claimResult', { success: false, message: 'Carte non adiacenti!' });
      return;
    }

    // Controlla proprietà delle carte
    const owner1 = room.owners[r1][c1];
    const owner2 = room.owners[r2][c2];

    if (!room.allowSteal) {
      // Senza furto: non puoi toccare carte dell'avversario
      const enemyId = room.players.find(p => p.id !== socket.id)?.id;
      if (owner1 === enemyId || owner2 === enemyId) {
        socket.emit('claimResult', { success: false, message: 'Carta dell\'avversario!' });
        return;
      }
      // Entrambe già tue: inutile
      if (owner1 === socket.id && owner2 === socket.id) {
        socket.emit('claimResult', { success: false, message: 'Sono già tue!' });
        return;
      }
    } else {
      // Con furto: almeno una carta non deve essere già tua
      if (owner1 === socket.id && owner2 === socket.id) {
        socket.emit('claimResult', { success: false, message: 'Sono già tue!' });
        return;
      }
    }

    // Verifica simbolo
    const card1 = room.grid[r1][c1];
    const card2 = room.grid[r2][c2];
    const common = findCommonSymbol(card1, card2);

    if (symbol !== common) {
      socket.emit('claimResult', { success: false, message: 'Simbolo sbagliato!' });
      return;
    }

    // Conquista le carte
    const stolen = [];
    if (owner1 !== null && owner1 !== socket.id) stolen.push({ r: r1, c: c1, from: owner1 });
    if (owner2 !== null && owner2 !== socket.id) stolen.push({ r: r2, c: c2, from: owner2 });

    room.owners[r1][c1] = socket.id;
    room.owners[r2][c2] = socket.id;

    const finished = checkWinner(room);

    io.to(currentRoom).emit('cardsClaimed', {
      r1, c1, r2, c2,
      owner: socket.id,
      owners: room.owners,
      scores: room.scores,
      stolen: stolen.length > 0
    });

    if (finished) {
      const winnerPlayer = room.players.find(p => p.id === room.winner);
      io.to(currentRoom).emit('gameOver', {
        winner: room.winner,
        winnerName: room.winner === 'draw' ? null : winnerPlayer?.name,
        scores: room.scores
      });
    }
  });

  socket.on('playAgain', () => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room) return;

    const cards = generateCards(25);
    const grid = [];
    const owners = [];
    for (let r = 0; r < 5; r++) {
      grid.push(cards.slice(r * 5, r * 5 + 5));
      owners.push([null, null, null, null, null]);
    }
    room.grid = grid;
    room.owners = owners;
    room.scores = {};
    room.players.forEach(p => room.scores[p.id] = 0);
    room.finished = false;
    room.winner = null;

    const gameState = {
      grid: room.grid,
      owners: room.owners,
      players: room.players,
      scores: room.scores,
      allowSteal: room.allowSteal,
      totalCards: room.totalCards
    };

    io.to(currentRoom).emit('gameStart', gameState);
  });

  socket.on('disconnect', () => {
    console.log('Disconnesso:', socket.id);
    if (currentRoom) {
      const room = rooms.get(currentRoom);
      if (room) {
        io.to(currentRoom).emit('playerLeft', { playerId: socket.id });
        rooms.delete(currentRoom);
        broadcastRoomList();
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, async () => {
  console.log(`Server avviato su http://localhost:${PORT}`);

  if (process.argv.includes('--online')) {
    try {
      const localtunnel = require('localtunnel');
      const tunnel = await localtunnel({ port: PORT });
      console.log('');
      console.log('========================================');
      console.log('  GIOCO ONLINE ATTIVO!');
      console.log(`  Condividi questo link: ${tunnel.url}`);
      console.log('========================================');
      console.log('');

      tunnel.on('close', () => console.log('Tunnel chiuso.'));
      tunnel.on('error', (err) => console.error('Errore tunnel:', err));
    } catch (err) {
      console.error('Impossibile creare tunnel online:', err.message);
      console.log('Il gioco è comunque disponibile su http://localhost:' + PORT);
    }
  }
});
