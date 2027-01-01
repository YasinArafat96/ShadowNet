// EXTRA 22: the browser speaks the decrypted text with a voice that is installed
// on THIS computer. Voices that work over the internet are never used, because
// they would send the secret text to another company.
import { MASKS } from '../../../shared/voices.js';
import { air } from './sound.js';

const MAN = /david|mark|george|james|daniel|alex|fred|guy|ryan|male(?!.*fe)|man\b/i, WOMAN = /zira|susan|hazel|jenny|samantha|karen|moira|tessa|aria|female|woman/i;
const all = () => new Promise((done) => { const s = window.speechSynthesis; if (!s) return done([]); const now = s.getVoices(); if (now.length) return done(now); const t = setTimeout(() => done(s.getVoices()), 1200); s.addEventListener?.('voiceschanged', () => { clearTimeout(t); done(s.getVoices()); }, { once: true }); });
export async function pickVoice(mask, text) {
  const local = (await all()).filter((v) => v.localService), code = /[\u0980-\u09ff]/.test(text) ? 'bn' : 'en', fit = local.filter((v) => v.lang.toLowerCase().startsWith(code)), want = MASKS[mask]?.want === 'man' ? MAN : WOMAN;
  return fit.find((v) => want.test(v.name)) ?? fit[0] ?? null;
}
let stopNow = null;
export const hush = () => { stopNow?.(); };
/* Plays one message. onAt(part) tells how far it is, from 0 to 1. */
export async function play({ text, mask, pitch, rate, place }, { onAt, onEnd }) {
  hush(); const voice = await pickVoice(mask, text);
  if (!voice) throw new Error(/[\u0980-\u09ff]/.test(text) ? 'This computer has no Bangla voice. Press “Show the words” to read it.' : 'This computer has no voice installed. Press “Show the words” to read it.');
  const quietAir = air(place), parts = text.match(/[^.!?।\n]+[.!?।\n]*/g) ?? [text], keep = []; let i = 0, base = 0, at = 0, over = false, last = performance.now();
  const end = (how) => { if (over) return; over = true; clearInterval(tick); stopNow = null; speechSynthesis.cancel(); quietAir(); if (how === 'done') onAt(1); onEnd(how); };
  // Some voices do not report their words, so the position is also estimated.
  const tick = setInterval(() => { const now = performance.now(); at = Math.min(base + (parts[i - 1]?.length ?? 0), at + ((now - last) / 1000) * 14 * rate); last = now; onAt(Math.min(0.99, at / text.length)); }, 60);
  const next = () => {
    if (over) return; if (i >= parts.length) return end('done'); const u = new SpeechSynthesisUtterance(parts[i]), start = base; keep.push(u); u.voice = voice; u.lang = voice.lang; u.pitch = pitch; u.rate = rate;
    u.onboundary = (e) => { at = start + e.charIndex; }; u.onend = () => { base = start + parts[i - 1].length; at = base; next(); }; u.onerror = (e) => { if (!['interrupted', 'canceled'].includes(e.error)) end('error'); }; i++; speechSynthesis.speak(u);
  };
  stopNow = () => end('stopped'); next();
}
// Every message gets a slightly different disguise, so that two messages from
// one agent do not sound like the same person.
export const disguise = (mask) => { const m = MASKS[mask], r = (v, by, lo, hi) => Math.round(Math.max(lo, Math.min(hi, v + (Math.random() - 0.5) * by)) * 100) / 100; return { mask, pitch: r(m.pitch, 0.3, 0, 2), rate: r(m.rate, 0.14, 0.7, 1.5) }; };
