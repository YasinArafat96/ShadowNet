/* EXTRA 22  ·  CRACKING: what burning is for a letter. First the glass cracks,
   and it can still be stopped. Then the server erases it, and it falls apart. */
import { useEffect, useMemo, useState } from 'react';
import { isStill } from './motion.js';
import { crackle, shatter } from './sound.js';

export default function Shatter({ target, onFull, onDone, onFail, ms = 1700 }) {
  const [part, setPart] = useState(0), [html, setHtml] = useState(null);
  const { lines, shards } = useMemo(() => {
    const S = 12, R = [0, 13, 34, 120], cx = 56, cy = 42, a = Array.from({ length: S }, (_, i) => ((i + (Math.random() - 0.5) * 0.7) / S) * 6.2832), w = R.map(() => a.map(() => 0.8 + Math.random() * 0.4)), at = (i, r) => { const k = i % S, d = r === 0 ? 0 : R[r] * (r === 3 ? 1 : w[r][k]); return [cx + Math.cos(a[k]) * d, cy + Math.sin(a[k]) * d]; }, poly = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < S; i++) { const pts = r === 0 ? [at(i, 0), at(i, 1), at(i + 1, 1)] : [at(i, r), at(i, r + 1), at(i + 1, r + 1), at(i + 1, r)], mx = pts.reduce((n, p) => n + Math.max(0, Math.min(100, p[0])), 0) / pts.length; poly.push({ clip: `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(',')})`, x: (mx - cx) * (3 + Math.random() * 3), y: 380 + Math.random() * 420, r: (Math.random() - 0.5) * 260, d: r * 0.05 + Math.random() * 0.12 }); }
    const path = (i) => { let d = `M${cx} ${cy}`, [ex, ey] = at(i, 3); for (let k = 1; k <= 7; k++) { const t = k / 7, j = k === 7 ? 0 : 3.4; d += `L${cx + (ex - cx) * t + (Math.random() - 0.5) * j} ${cy + (ey - cy) * t + (Math.random() - 0.5) * j}`; } return d; };
    return { shards: poly, lines: [...a.map((_, i) => ({ d: path(i), at: 0.05 + (i * 5 % S) / S * 0.62 })), ...[1, 2].flatMap((r) => a.map((_, i) => ({ d: `M${at(i, r)}L${at(i + 1, r)}`, at: 0.2 + r * 0.2 + Math.random() * 0.2 })))] };
  }, []);
  useEffect(() => {
    let on = true; const t0 = performance.now(), len = isStill() ? 300 : ms; let heard = 0;
    const t = setInterval(() => { const p = Math.min(1, (performance.now() - t0) / len); if (p * 6 > heard) { heard++; crackle(); } setPart(p); if (p < 1) return; clearInterval(t); (async () => { try { await onFull?.(); if (!on) return; shatter(); setHtml(target.current?.outerHTML ?? ''); setTimeout(() => on && onDone(), isStill() ? 100 : 1700); } catch (e) { if (on) onFail(e.message); } })(); }, 40);
    return () => { on = false; clearInterval(t); };
  }, []);
  return <div className={`breaking ${html !== null ? 'fallen' : ''}`} role="alert" aria-label="Cracking">{html === null ? <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{lines.map((l, i) => <path key={i} d={l.d} pathLength="1" strokeDasharray="1" strokeDashoffset={Math.max(0, 1 - Math.max(0, part - l.at) * 6)} />)}</svg> : shards.map((s, i) => <div key={i} className="shard6" style={{ clipPath: s.clip, '--x': `${s.x}px`, '--y': `${s.y}px`, '--r': `${s.r}deg`, '--d': `${s.d}s` }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />)}</div>;
}
