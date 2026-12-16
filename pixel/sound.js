// Petits sons 8 bits synthetises (Web Audio), aucun fichier.
let ac = null, out = null, muted = false, timer = 0;
function ready() {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume();
  return true;
}
function tone(f, d, { type = 'square', v = 0.08, to = f, at = 0 } = {}) {
  if (!ready()) return;
  const t = (at || ac.currentTime), o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
}
let nb = null;
function hiss(d, freq, v = 0.1) {
  if (!ready()) return;
  if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = nb; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d);
}
export const sfx = {
  step: (wood) => (wood ? tone(130 + Math.random() * 30, 0.05, { type: 'triangle', v: 0.09, to: 80 }) : hiss(0.06, 1500, 0.07)),
  door: () => { tone(190, 0.1, { type: 'triangle', v: 0.14, to: 120 }); setTimeout(() => tone(110, 0.09, { type: 'triangle', v: 0.16, to: 70 }), 110); },
  shutter: () => { for (let i = 0; i < 6; i++) setTimeout(() => hiss(0.05, 900, 0.14), i * 85); },
  click: () => tone(900, 0.03, { v: 0.05 }), fire: () => hiss(0.5, 420, 0.3), water: () => { for (let i = 0; i < 5; i++) setTimeout(() => tone(700 + Math.random() * 500, 0.06, { type: 'sine', v: 0.06, to: 400 }), i * 55); },
  harvest: () => { tone(520, 0.07, { v: 0.06 }); setTimeout(() => tone(780, 0.1, { v: 0.06 }), 70); }, meow: () => { tone(620, 0.16, { type: 'sawtooth', v: 0.04, to: 880 }); setTimeout(() => tone(880, 0.25, { type: 'sawtooth', v: 0.04, to: 480 }), 150); },
  sleep: () => [523, 440, 349, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, { type: 'triangle', v: 0.1 }), i * 170)),
};
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.5; }
// ritournelle maison : quatre accords, melodie pentatonique qui varie a chaque tour
export function music(on) {
  clearInterval(timer); if (!on || !ready()) return;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12), CH = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]], SC = [72, 74, 76, 79, 81, 84]; let i = 0, k = 2, next = ac.currentTime + 0.1;
  timer = setInterval(() => {
    while (next < ac.currentTime + 0.3) {
      const c = CH[Math.floor(i / 8) % 4], b = i % 8; if (b % 4 === 0) tone(hz(c[0]), 0.5, { type: 'triangle', v: 0.13, at: next }); if (b % 2 === 1) tone(hz(c[1 + (b >> 1) % 2]), 0.22, { type: 'triangle', v: 0.06, at: next });
      if (b === 0 || Math.random() < 0.55) { k = Math.max(0, Math.min(5, k + Math.floor(Math.random() * 3) - 1)); tone(hz(SC[k]), 0.26, { v: 0.032, at: next }); } i++; next += 0.23;
    }
  }, 90);
}
