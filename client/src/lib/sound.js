// Small sounds made with the Web Audio API. The browser allows them only after a click.
let ctx, quiet = false;
export const setQuiet = (v) => { quiet = v; };
export const isQuiet = () => quiet;
function tone(hz, len, vol, type = 'sine', at = 0, end = hz) { try { if (quiet) return; ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(end, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len); } catch { /* no sound available */ } }
export const tick = (fast) => { tone(fast ? 1250 : 880, 0.06, 0.09, 'square'); if (fast) tone(1250, 0.05, 0.06, 'square', 0.5); };
// "Lub-dub": two soft thumps. A deep note for headphones and good speakers, and
// a higher one so that small laptop speakers can play it too. Louder when urgent.
export function heartbeat(stage, bpm) {
  const loud = { calm: 0.55, low: 0.75, red: 0.95, grace: 1 }[stage] ?? 0, gap = Math.min(0.3, (60 / bpm) * 0.34);
  if (!loud) return;
  tone(68, 0.17, 0.8 * loud, 'sine', 0, 38); tone(150, 0.09, 0.26 * loud, 'triangle', 0, 70);
  tone(84, 0.13, 0.5 * loud, 'sine', gap, 48); tone(185, 0.07, 0.16 * loud, 'triangle', gap, 90);
}
export const flatline = () => tone(620, 2.6, 0.1);
export const thud = () => { tone(130, 0.28, 0.5, 'sine', 0, 45); tone(420, 0.05, 0.12, 'triangle'); };
export const latch = () => { tone(210, 0.12, 0.3, 'triangle', 0, 90); tone(1500, 0.04, 0.12, 'square', 0.02); tone(95, 0.3, 0.45, 'sine', 0.04, 50); };
export const alarm = (times) => { for (let i = 0; i < times; i++) { tone(440, 0.42, 0.09, 'sawtooth', i * 0.9, 660); tone(660, 0.42, 0.09, 'sawtooth', i * 0.9 + 0.43, 440); } };
export const scanned = () => { tone(520, 0.14, 0.09); tone(780, 0.24, 0.1, 'sine', 0.13); };
export const key = () => tone(700, 0.05, 0.05, 'triangle');

// EXTRA 20: a soft engine. Gives back a function that stops it.
export function engine() {
  try {
    if (quiet) return () => {}; ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume();
    const n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.2; }
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), vol = ctx.createGain(); src.buffer = buf; src.loop = true; low.type = 'lowpass'; low.frequency.setValueAtTime(240, ctx.currentTime); low.frequency.linearRampToValueAtTime(620, ctx.currentTime + 3); vol.gain.setValueAtTime(0.0001, ctx.currentTime); vol.gain.exponentialRampToValueAtTime(0.34, ctx.currentTime + 1.6); src.connect(low).connect(vol).connect(ctx.destination); src.start();
    return () => { try { vol.gain.cancelScheduledValues(ctx.currentTime); vol.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4); src.stop(ctx.currentTime + 2); } catch { /* already off */ } };
  } catch { return () => {}; }
}
export const chime = () => { tone(784, 0.5, 0.12); tone(622, 0.9, 0.12, 'sine', 0.42); };
// EXTRA 22: background noise for voice messages, and breaking glass.
const hiss = (sec) => { const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; };
export function air(kind) {
  if (!kind || kind === 'none' || quiet) return () => {};
  try {
    ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), t = ctx.currentTime; s.buffer = hiss(3); s.loop = true; f.type = kind === 'radio' ? 'bandpass' : kind === 'rain' ? 'highpass' : 'lowpass'; f.frequency.value = { radio: 1900, rain: 2600, train: 260 }[kind]; v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime({ radio: 0.06, rain: 0.035, train: 0.32 }[kind], t + 0.5); s.connect(f).connect(v).connect(ctx.destination); s.start();
    const beat = kind === 'train' ? setInterval(() => { tone(90, 0.09, 0.22, 'triangle', 0, 50); tone(84, 0.09, 0.18, 'triangle', 0.17, 46); }, 720) : kind === 'radio' ? setInterval(() => tone(1400 + Math.random() * 900, 0.05, 0.012, 'square'), 1300) : 0;
    return () => { clearInterval(beat); try { v.gain.cancelScheduledValues(ctx.currentTime); v.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15); s.stop(ctx.currentTime + 1); } catch { /* already off */ } };
  } catch { return () => {}; }
}
const burst = (sec, hz, vol, at = 0) => { const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = hiss(sec); f.type = 'highpass'; f.frequency.value = hz; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0001, t + sec); s.connect(f).connect(v).connect(ctx.destination); s.start(t); };
export const crackle = () => { try { if (quiet) return; ctx ??= new AudioContext(); burst(0.07, 1800, 0.5); burst(0.05, 3200, 0.3, 0.05); tone(2100, 0.05, 0.1, 'square', 0, 900); } catch { /* no sound */ } };
export const shatter = () => { try { if (quiet) return; ctx ??= new AudioContext(); burst(0.5, 2200, 0.7); for (let i = 0; i < 16; i++) tone(2200 + Math.random() * 4200, 0.16 + Math.random() * 0.3, 0.05, 'sine', 0.04 + Math.random() * 0.7); tone(120, 0.25, 0.5, 'sine', 0, 50); } catch { /* no sound */ } };
