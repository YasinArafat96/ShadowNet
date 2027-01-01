import { isStill } from './motion.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

export const useNow = (ms = 1000) => { const [n, set] = useState(Date.now()); useEffect(() => { const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms]); return n; };

export function useLoad(path, pollMs) {
  const [state, set] = useState({ data: null, error: null });
  const load = useCallback(async (poll) => { try { const data = await api.get(path, { poll }); set({ data, error: null }); return data; } catch (e) { if (!poll) set({ data: null, error: e.message }); } }, [path]);
  useEffect(() => { load(false); if (!pollMs) return; const t = setInterval(() => load(true), pollMs); return () => clearInterval(t); }, [load, pollMs]);
  return { ...state, reload: () => load(false) };
}

// Runs a button action, remembers "busy" and shows the error text beside it.
export function useAction() {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [note, setNote] = useState('');
  const run = async (fn, done) => { setBusy(true); setError(''); setNote(''); try { const r = await fn(); if (done) setNote(done); return r ?? true; } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const message = error ? <p className="error" role="alert">{error}</p> : note ? <p className="note" role="status">{note}</p> : null;
  return { busy, run, message, error, setError };
}

export const Field = ({ label, hint, children }) => <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
export const Hex = ({ v, max = 200 }) => <code className="hex">{v?.length > max ? v.slice(0, max) + '…' : v}</code>;
export const Tabs = ({ value, onChange, items, label }) => <div className="tabs" role="tablist" aria-label={label}>{items.map(([k, t, n]) => <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}>{t}{n ? <b>{n}</b> : null}</button>)}</div>;
export const State = ({ load, children }) => (load.error ? <p className="error" role="alert">{load.error}</p> : load.data ? children(load.data) : <p className="muted" role="status">Decrypting…</p>);

export const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 45 ? 'just now' : s < 3600 ? `${Math.max(1, Math.round(s / 60))} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : new Date(t).toLocaleDateString(); };
export const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = (n) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`; };

// A dangerous action needs a long press, like turning a real key.
export function Hold({ children, onDone, ms = 1100, className = '', disabled }) {
  const [on, set] = useState(false), [hint, setHint] = useState(false), timer = useRef();
  const go = () => { if (disabled || timer.current) return; set(true); timer.current = setTimeout(() => { stop(); onDone(); }, ms); };
  // Released too early: tell the person to keep holding.
  const early = () => { if (timer.current) { setHint(true); setTimeout(() => setHint(false), 1600); } stop(); };
  const stop = () => { clearTimeout(timer.current); timer.current = null; set(false); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return <button type="button" disabled={disabled} className={`hold ${className} ${on ? 'on' : ''}`} style={{ '--ms': ms + 'ms' }} title="Press and hold" onPointerDown={go} onPointerUp={early} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go())} onKeyUp={early}><span>{hint ? 'Keep holding' : children}</span></button>;
}

export function Copy({ text, children = 'Copy' }) {
  const [t, set] = useState(children);
  return <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(text); set('Copied'); } catch { set('Select the text and copy it'); } setTimeout(() => set(children), 1800); }}>{t}</button>;
}

// Text that settles from cipher noise into words. Used once, on the title.
export function Decrypt({ text }) {
  const [out, set] = useState(text);
  useEffect(() => {
    if (isStill()) return;
    const pool = 'ABCDEF0123456789'; let n = 0;
    const t = setInterval(() => { n += 0.5; set(Array.from(text, (c, i) => (i < n || c === ' ' ? c : pool[Math.floor(Math.random() * 16)])).join('')); if (n >= text.length) clearInterval(t); }, 32);
    return () => clearInterval(t);
  }, [text]);
  return <span aria-label={text}><span aria-hidden="true">{out}</span></span>;
}

/* FEATURE 1: red warning lines run over the whole page first. During that time it
   can still be stopped. When the page is full, it is destroyed and catches fire. */
export function Burning({ onFull, onDone, onFail, ms = 2300 }) {
  const [fire, setFire] = useState(false), [late, setLate] = useState(false); // late = can no longer be stopped
  useEffect(() => { let on = true; const t = setTimeout(async () => { setLate(true); try { await onFull?.(); if (on) setFire(true); } catch (e) { if (on) onFail(e.message); } }, ms); return () => { on = false; clearTimeout(t); }; }, []);
  return <div className={`burnlines ${late ? 'full' : ''}`} style={{ '--ms': ms + 'ms' }} role="alert"><i /><b>Burning</b>{fire && <Burn onDone={onDone} />}</div>;
}

/* FEATURE 1: the paper really burns away. A noise map decides which spot goes next. */
export function Burn({ onDone }) {
  const ref = useRef();
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'), W = (cv.width = 220), H = (cv.height = Math.max(80, Math.round((220 * cv.clientHeight) / (cv.clientWidth || 1))));
    if (isStill()) { onDone(); return; }
    const grid = Array.from({ length: 900 }, Math.random), at = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, q = (a, b) => grid[((b % 30) * 30 + (a % 30)) % 900], s = (t) => t * t * (3 - 2 * t); return (q(i, j) * (1 - s(u)) + q(i + 1, j) * s(u)) * (1 - s(v)) + (q(i, j + 1) * (1 - s(u)) + q(i + 1, j + 1) * s(u)) * s(v); };
    const heat = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) heat[y * W + x] = 0.55 * at(x / 26, y / 26) + 0.25 * at(x / 9, y / 9) + 0.55 * (1 - y / H) + 0.08 * Math.abs(x / W - 0.5);
    const img = g.createImageData(W, H), room = getComputedStyle(document.documentElement).getPropertyValue('--room-rgb').split(',').map(Number);
    let raf, t0;
    const frame = (now) => {
      t0 ??= now; const lim = ((now - t0) / 2300) * 1.5 - 0.05;
      for (let i = 0; i < heat.length; i++) {
        const d = lim - heat[i], p = i * 4;
        if (d < -0.07) img.data[p + 3] = 0;
        else if (d < 0) { img.data[p] = 60; img.data[p + 1] = 26; img.data[p + 2] = 6; img.data[p + 3] = 235 * (1 + d / 0.07); }
        else if (d < 0.035) { img.data[p] = 255; img.data[p + 1] = 120 + 110 * (1 - d / 0.035); img.data[p + 2] = 40; img.data[p + 3] = 255; }
        else { img.data[p] = room[0]; img.data[p + 1] = room[1]; img.data[p + 2] = room[2]; img.data[p + 3] = 255; }
      }
      g.putImageData(img, 0, 0);
      if (lim < 1.45) raf = requestAnimationFrame(frame); else onDone();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="burning" aria-hidden="true" />;
}
