// Synthesized retro sound effects (no audio files). Off by default.
let ctx = null;
let enabled = false;

export function setSound(on) { enabled = on; if (on) unlock(); }

export function unlock() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}

function tone(freq, start, dur, type = 'square', vol = 0.08) {
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const SFX = {
  tap: () => tone(880, 0, 0.05, 'square', 0.04),
  check: () => { tone(660, 0, 0.08); tone(990, 0.08, 0.12); },
  timer: () => { [0, 0.25, 0.5].forEach((s) => tone(1046, s, 0.15, 'square', 0.1)); },
  win: () => { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.16, 'square', 0.08)); tone(130, 0, 0.7, 'triangle', 0.1); },
  rankup: () => { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.09, 0.2, 'sawtooth', 0.05)); },
};

export function play(name) {
  if (!enabled) return;
  unlock();
  if (!ctx) return;
  try { SFX[name]?.(); } catch { /* ignore */ }
}
