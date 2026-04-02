// Effetti sonori sintetizzati con Web Audio API — nessun file esterno necessario
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function getCtx() {
  if (!audioCtx) audioCtx = new AudioCtx();
  return audioCtx;
}

// Utility: suona una nota
function playTone(freq, duration, type = 'sine', volume = 0.3, delay = 0) {
  const ctx = getCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + delay);
  osc.stop(ctx.currentTime + delay + duration);
}

// Rumore breve (per click)
function playNoise(duration, volume = 0.1) {
  const ctx = getCtx();
  const bufferSize = ctx.sampleRate * duration;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

const SFX = {
  // Click su carta
  cardClick() {
    playTone(800, 0.08, 'sine', 0.15);
  },

  // Conquista collegamento
  claim() {
    playTone(523, 0.12, 'triangle', 0.3);
    playTone(659, 0.12, 'triangle', 0.3, 0.1);
    playTone(784, 0.2, 'triangle', 0.35, 0.2);
  },

  // Furto collegamento
  steal() {
    playTone(440, 0.1, 'sawtooth', 0.2);
    playTone(554, 0.1, 'sawtooth', 0.2, 0.08);
    playTone(659, 0.1, 'sawtooth', 0.2, 0.16);
    playTone(880, 0.25, 'sawtooth', 0.25, 0.24);
  },

  // Errore — simbolo sbagliato
  error() {
    playTone(300, 0.15, 'square', 0.2);
    playTone(200, 0.25, 'square', 0.2, 0.12);
  },

  // Avversario conquista
  enemyClaim() {
    playTone(350, 0.15, 'sine', 0.15);
    playTone(300, 0.2, 'sine', 0.15, 0.12);
  },

  // Avversario ti ruba un link
  enemySteal() {
    playTone(500, 0.1, 'sawtooth', 0.15);
    playTone(350, 0.1, 'sawtooth', 0.15, 0.08);
    playTone(200, 0.3, 'sawtooth', 0.2, 0.16);
  },

  // Vittoria
  victory() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      playTone(freq, 0.3, 'triangle', 0.3, i * 0.15);
    });
    // Accordo finale
    setTimeout(() => {
      playTone(523, 0.6, 'triangle', 0.2);
      playTone(659, 0.6, 'triangle', 0.2);
      playTone(784, 0.6, 'triangle', 0.2);
      playTone(1047, 0.6, 'triangle', 0.2);
    }, 650);
  },

  // Sconfitta
  defeat() {
    playTone(400, 0.3, 'sine', 0.25);
    playTone(350, 0.3, 'sine', 0.25, 0.25);
    playTone(300, 0.3, 'sine', 0.25, 0.5);
    playTone(200, 0.6, 'sine', 0.3, 0.75);
  },

  // Pareggio
  draw() {
    playTone(440, 0.2, 'triangle', 0.25);
    playTone(440, 0.2, 'triangle', 0.25, 0.25);
    playTone(523, 0.4, 'triangle', 0.3, 0.5);
  },

  // Partita iniziata
  gameStart() {
    playTone(440, 0.1, 'triangle', 0.2);
    playTone(554, 0.1, 'triangle', 0.2, 0.1);
    playTone(659, 0.15, 'triangle', 0.25, 0.2);
    playNoise(0.15, 0.08);
  },

  // Symbol picker aperto
  pickerOpen() {
    playTone(600, 0.06, 'sine', 0.12);
    playTone(900, 0.08, 'sine', 0.12, 0.05);
  }
};
