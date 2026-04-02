// Generazione carte stile Dobble usando piano proiettivo finito di ordine p
// Per p=5: 31 carte, 6 simboli per carta, 31 simboli totali
// Ogni coppia di carte condivide esattamente 1 simbolo

const SYMBOLS = [
  '🌟', '🔥', '💎', '🎯', '🌈', '⚡', '🍀', '🎲',
  '🌙', '❄️', '🎵', '🦋', '🌺', '🍄', '🐙', '🎃',
  '🔔', '🧲', '🪐', '🦊', '🐬', '🌵', '🍒', '🎸',
  '🧊', '🦉', '🌻', '🍕', '🎩', '🐢', '🔮'
];

function generateProjectivePlane(p) {
  // Genera piano proiettivo di ordine p (p primo)
  // Produce p² + p + 1 carte, ciascuna con p + 1 simboli
  const cards = [];

  // Tipo 1: carte (m, b) -> contengono simboli {m*i + b mod p : i in 0..p-1} + simbolo_extra(m)
  // Tipo 2: carte verticali (c) -> contengono simboli {c + p*i : ... }
  // Tipo 3: carta all'infinito

  // Simboli: 0..p²-1 sono i simboli "normali", p²..p²+p sono i simboli "all'infinito"

  // Carte normali: y = mx + b per m in 0..p-1, b in 0..p-1
  for (let m = 0; m < p; m++) {
    for (let b = 0; b < p; b++) {
      const card = [];
      for (let x = 0; x < p; x++) {
        card.push((m * x + b) % p + x * p); // punto (x, mx+b mod p) -> indice x*p + y
      }
      card.push(p * p + m); // punto all'infinito (m)
      cards.push(card);
    }
  }

  // Carte verticali: x = c per c in 0..p-1
  for (let c = 0; c < p; c++) {
    const card = [];
    for (let y = 0; y < p; y++) {
      card.push(c * p + y); // punto (c, y) -> indice c*p + y
    }
    card.push(p * p + p); // punto all'infinito speciale
    cards.push(card);
  }

  // Carta all'infinito: contiene tutti i punti all'infinito
  const infinityCard = [];
  for (let m = 0; m <= p; m++) {
    infinityCard.push(p * p + m);
  }
  cards.push(infinityCard);

  return cards;
}

function generateCards(count) {
  const p = 5; // ordine del piano proiettivo
  const allCards = generateProjectivePlane(p);

  // Mescola e prendi 'count' carte
  const shuffled = allCards.sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, count);

  // Mappa indici numerici a emoji
  // Trova tutti i simboli usati
  const usedSymbols = new Set();
  selected.forEach(card => card.forEach(s => usedSymbols.add(s)));

  // Crea mapping
  const symbolList = [...usedSymbols];
  // Mescola i simboli emoji disponibili
  const shuffledEmojis = [...SYMBOLS].sort(() => Math.random() - 0.5);

  const mapping = {};
  symbolList.forEach((s, i) => {
    mapping[s] = shuffledEmojis[i % shuffledEmojis.length];
  });

  // Converti carte in emoji e mescola i simboli dentro ogni carta
  return selected.map(card =>
    card.map(s => mapping[s]).sort(() => Math.random() - 0.5)
  );
}

// Verifica: ogni coppia deve condividere esattamente 1 simbolo
function verify(cards) {
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const common = cards[i].filter(s => cards[j].includes(s));
      if (common.length !== 1) {
        console.error(`Carte ${i} e ${j} condividono ${common.length} simboli:`, common);
        return false;
      }
    }
  }
  console.log(`Verifica OK: ${cards.length} carte, ogni coppia condivide esattamente 1 simbolo`);
  return true;
}

module.exports = { generateCards, SYMBOLS, verify };

// Test se eseguito direttamente
if (require.main === module) {
  const cards = generateCards(25);
  verify(cards);
  console.log('Esempio carta:', cards[0]);
}
