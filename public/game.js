const socket = io();

// State
let myId = null;
let gameState = null;
let selectedCard = null; // { r, c }

// DOM elements
const lobbyScreen = document.getElementById('lobby');
const gameScreen = document.getElementById('game');
const btnCreate = document.getElementById('btnCreate');
const playerNameInput = document.getElementById('playerName');
const allowStealInput = document.getElementById('allowSteal');
const roomListEl = document.getElementById('roomList');
const waitingMessage = document.getElementById('waitingMessage');
const roomCodeDisplay = document.getElementById('roomCodeDisplay');
const errorMessage = document.getElementById('errorMessage');
const gridEl = document.getElementById('grid');
const symbolPicker = document.getElementById('symbolPicker');
const symbolOptions = document.getElementById('symbolOptions');
const cancelPick = document.getElementById('cancelPick');
const feedbackEl = document.getElementById('feedback');
const gameOverEl = document.getElementById('gameOver');
const gameOverTitle = document.getElementById('gameOverTitle');
const gameOverScores = document.getElementById('gameOverScores');
const btnPlayAgain = document.getElementById('btnPlayAgain');

// LOBBY
btnCreate.addEventListener('click', () => {
  const name = playerNameInput.value.trim() || 'Giocatore';
  socket.emit('createRoom', {
    playerName: name,
    allowSteal: allowStealInput.checked
  });
});

playerNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') btnCreate.click();
});

function joinRoom(roomId) {
  const name = playerNameInput.value.trim() || 'Giocatore';
  socket.emit('joinRoom', { roomId, playerName: name });
}

socket.on('roomList', (rooms) => {
  if (!roomListEl) return;
  if (rooms.length === 0) {
    roomListEl.innerHTML = '<p class="no-rooms">Nessuna stanza disponibile</p>';
    return;
  }
  roomListEl.innerHTML = '';
  rooms.forEach(room => {
    const item = document.createElement('div');
    item.className = 'room-item';
    item.innerHTML = `
      <div class="room-item-info">
        <span class="room-host">${escapeHtml(room.host)}</span>
        <span class="room-mode">${room.allowSteal ? 'Furto attivo' : 'Senza furto'}</span>
      </div>
      <button class="room-join-btn">Entra</button>
    `;
    item.querySelector('.room-join-btn').addEventListener('click', () => joinRoom(room.id));
    roomListEl.appendChild(item);
  });
});

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

socket.on('roomCreated', ({ roomId, playerId }) => {
  myId = playerId;
  waitingMessage.classList.remove('hidden');
  roomCodeDisplay.textContent = roomId;
  btnCreate.disabled = true;
  btnJoin.disabled = true;
});

socket.on('waitingForPlayer', () => {});

socket.on('error', ({ message }) => {
  showError(message);
  SFX.error();
});

socket.on('gameStart', (state) => {
  gameState = state;
  if (!myId) myId = socket.id;
  lobbyScreen.classList.add('hidden');
  gameScreen.classList.remove('hidden');
  gameOverEl.classList.add('hidden');
  selectedCard = null;
  symbolPicker.classList.add('hidden');
  renderGame();
  SFX.gameStart();
});

socket.on('cardsClaimed', ({ r1, c1, r2, c2, owner, owners, scores, stolen }) => {
  gameState.owners = owners;
  gameState.scores = scores;
  updateCardColors();
  updateScores();

  if (owner === myId) {
    if (stolen) {
      showFeedback('Rubato!', 'steal');
      SFX.steal();
    } else {
      showFeedback('Conquistato!', 'success');
      SFX.claim();
    }
  } else {
    if (stolen) {
      showFeedback('Ti hanno rubato una carta!', 'error');
      SFX.enemySteal();
    } else {
      showFeedback('Avversario ha conquistato!', 'error');
      SFX.enemyClaim();
    }
  }
});

socket.on('claimResult', ({ success, message }) => {
  if (!success) {
    showFeedback(message, 'error');
    SFX.error();
  }
});

socket.on('gameOver', ({ winner, winnerName, scores }) => {
  gameOverEl.classList.remove('hidden');
  const p1 = gameState.players[0];
  const p2 = gameState.players[1];
  const s1 = scores[p1.id];
  const s2 = scores[p2.id];

  if (winner === 'draw') {
    gameOverTitle.textContent = 'Pareggio!';
    gameOverTitle.style.color = '#fbbf24';
    SFX.draw();
  } else if (winner === myId) {
    gameOverTitle.textContent = 'Hai vinto!';
    gameOverTitle.style.color = '#22c55e';
    SFX.victory();
  } else {
    gameOverTitle.textContent = 'Hai perso!';
    gameOverTitle.style.color = '#ef4444';
    SFX.defeat();
  }

  gameOverScores.textContent = `${p1.name}: ${s1} — ${p2.name}: ${s2}`;
});

socket.on('playerLeft', () => {
  showFeedback('Avversario disconnesso!', 'error');
  SFX.error();
  setTimeout(() => location.reload(), 2000);
});

btnPlayAgain.addEventListener('click', () => {
  socket.emit('playAgain');
});

cancelPick.addEventListener('click', () => {
  selectedCard = null;
  symbolPicker.classList.add('hidden');
  document.querySelectorAll('.card').forEach(c => c.classList.remove('selected'));
  SFX.cardClick();
});

// RENDERING
function renderGame() {
  renderGrid();
  updateCardColors();
  updateScores();
  updatePlayerNames();
}

function updatePlayerNames() {
  const p1 = gameState.players[0];
  const p2 = gameState.players[1];
  document.getElementById('player1Name').textContent = p1.name;
  document.getElementById('player2Name').textContent = p2.name;

  if (myId === p1.id) {
    document.querySelector('.player1-info').style.fontWeight = '800';
  } else {
    document.querySelector('.player2-info').style.fontWeight = '800';
  }
}

function updateScores() {
  const p1 = gameState.players[0];
  const p2 = gameState.players[1];
  const s1 = gameState.scores[p1.id] || 0;
  const s2 = gameState.scores[p2.id] || 0;

  document.getElementById('player1Score').textContent = s1;
  document.getElementById('player2Score').textContent = s2;

  const total = gameState.totalCards;
  document.getElementById('progressPlayer1').style.width = `${(s1 / total) * 100}%`;
  document.getElementById('progressPlayer2').style.width = `${(s2 / total) * 100}%`;
}

function renderGrid() {
  gridEl.innerHTML = '';
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const card = gameState.grid[r][c];
      const cardEl = document.createElement('div');
      cardEl.className = 'card';
      cardEl.dataset.r = r;
      cardEl.dataset.c = c;

      card.forEach(sym => {
        const span = document.createElement('span');
        span.className = 'symbol';
        span.textContent = sym;
        cardEl.appendChild(span);
      });

      cardEl.addEventListener('click', () => onCardClick(r, c));
      gridEl.appendChild(cardEl);
    }
  }
}

function updateCardColors() {
  const cards = document.querySelectorAll('.card');
  const enemyId = gameState.players.find(p => p.id !== myId)?.id;

  cards.forEach(cardEl => {
    const r = parseInt(cardEl.dataset.r);
    const c = parseInt(cardEl.dataset.c);
    const owner = gameState.owners[r][c];

    // Rimuovi classi precedenti
    cardEl.classList.remove('card-player1', 'card-player2', 'card-mine', 'card-enemy', 'card-locked');

    if (owner === null) return;

    const player = gameState.players.find(p => p.id === owner);
    if (!player) return;

    if (player.color === '#3b82f6') {
      cardEl.classList.add('card-player1');
    } else {
      cardEl.classList.add('card-player2');
    }

    if (owner === myId) {
      cardEl.classList.add('card-mine');
    } else {
      cardEl.classList.add('card-enemy');
      // Senza furto: carte nemiche sono bloccate
      if (!gameState.allowSteal) {
        cardEl.classList.add('card-locked');
      }
    }
  });
}

// Ridisegna quando la finestra cambia dimensione
window.addEventListener('resize', () => {
  if (gameState) updateCardColors();
});

// GAME LOGIC
function onCardClick(r, c) {
  const cardEl = document.querySelectorAll('.card')[r * 5 + c];

  // Blocca carte dell'avversario senza furto
  if (cardEl.classList.contains('card-locked')) {
    SFX.error();
    showFeedback('Carta dell\'avversario!', 'error');
    return;
  }

  SFX.cardClick();

  if (!selectedCard) {
    selectedCard = { r, c };
    highlightCard(r, c, true);
  } else if (selectedCard.r === r && selectedCard.c === c) {
    selectedCard = null;
    highlightCard(r, c, false);
    symbolPicker.classList.add('hidden');
  } else {
    const dr = Math.abs(selectedCard.r - r);
    const dc = Math.abs(selectedCard.c - c);

    if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1)) {
      // Senza furto: blocca se entrambe sono già mie
      if (!gameState.allowSteal) {
        const o1 = gameState.owners[selectedCard.r][selectedCard.c];
        const o2 = gameState.owners[r][c];
        if (o1 === myId && o2 === myId) {
          SFX.error();
          showFeedback('Sono già tue!', 'error');
          selectedCard = null;
          document.querySelectorAll('.card').forEach(c => c.classList.remove('selected'));
          return;
        }
      }
      showSymbolPicker(selectedCard.r, selectedCard.c, r, c);
      SFX.pickerOpen();
    } else {
      document.querySelectorAll('.card').forEach(c => c.classList.remove('selected'));
      selectedCard = { r, c };
      highlightCard(r, c, true);
    }
  }
}

function highlightCard(r, c, on) {
  const cards = document.querySelectorAll('.card');
  const card = cards[r * 5 + c];
  if (on) card.classList.add('selected');
  else card.classList.remove('selected');
}

function showSymbolPicker(r1, c1, r2, c2) {
  const card1 = gameState.grid[r1][c1];
  const card2 = gameState.grid[r2][c2];

  const allSymbols = [...new Set([...card1, ...card2])].sort(() => Math.random() - 0.5);

  symbolOptions.innerHTML = '';
  allSymbols.forEach(sym => {
    const btn = document.createElement('button');
    btn.className = 'symbol-btn';
    btn.textContent = sym;
    btn.addEventListener('click', () => {
      socket.emit('claimCards', { r1, c1, r2, c2, symbol: sym });
      symbolPicker.classList.add('hidden');
      selectedCard = null;
      document.querySelectorAll('.card').forEach(c => c.classList.remove('selected'));
    });
    symbolOptions.appendChild(btn);
  });

  highlightCard(r2, c2, true);
  symbolPicker.classList.remove('hidden');
}

function showFeedback(message, type) {
  feedbackEl.className = `feedback-${type}`;
  feedbackEl.textContent = message;
  feedbackEl.classList.remove('hidden');
  feedbackEl.style.animation = 'none';
  feedbackEl.offsetHeight;
  feedbackEl.style.animation = '';
  setTimeout(() => feedbackEl.classList.add('hidden'), 1000);
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.classList.remove('hidden');
  setTimeout(() => errorMessage.classList.add('hidden'), 3000);
}
