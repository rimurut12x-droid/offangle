// Tiny synthesized sound effects (no audio files, nothing licensed).

let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip(freq, dur = 0.08, type = 'square', gain = 0.06, slide = 0) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  place: () => blip(520, 0.05, 'triangle', 0.08),
  lock: () => { blip(660, 0.06, 'square', 0.05); setTimeout(() => blip(990, 0.08, 'square', 0.05), 60); },
  spot: () => blip(880, 0.04, 'sine', 0.05),
  hit: () => blip(1200, 0.12, 'sawtooth', 0.05, -900),
  preAim: () => { blip(1400, 0.08, 'square', 0.05); setTimeout(() => blip(1870, 0.12, 'square', 0.05), 70); },
  down: () => blip(220, 0.35, 'sawtooth', 0.07, -160),
  tick: () => blip(300, 0.03, 'sine', 0.03),
  start: () => [440, 554, 659].forEach((f, i) => setTimeout(() => blip(f, 0.09, 'triangle', 0.07), i * 90)),
};

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}
