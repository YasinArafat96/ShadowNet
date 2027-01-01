// The launch console: one lock for each holder around a core. Every turned key
// feeds a beam into the core. With enough keys the core breaks open.
import { useEffect, useState } from 'react';
import { latch } from './sound.js';
import { Portrait } from './Scene.jsx';

const place = (i, n) => { const t = n === 1 ? 0.5 : i / (n - 1); return [90 + t * 820, 410]; };
export default function LaunchConsole({ d, live, show }) {
  const turned = d.holders.filter((h) => h.turned).length, open = d.status === 'open', heat = Math.min(1, turned / d.k);
  return <div className={`desk3 ${d.type} ${open ? 'open' : ''} ${show ? 'show' : ''}`} style={{ '--heat': heat }}>
    <i className="beacon left" /><i className="beacon right" />
    <svg viewBox="0 0 1000 480" aria-hidden="true">
      <defs><radialGradient id="ld-core"><stop offset="0" stopColor="#fff" /><stop offset=".3" stopColor="#ffe9b0" /><stop offset=".7" stopColor="#f0a53b" /><stop offset="1" stopColor="#a34c0c" /></radialGradient><linearGradient id="ld-steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a5b9bf" /><stop offset=".45" stopColor="#33474f" /><stop offset="1" stopColor="#0f1c22" /></linearGradient></defs>
      {d.holders.map((h, i) => { const [x, y] = place(i, d.n), p = `M${x} ${y}C${x} ${y - 130} ${500 + (x - 500) * 0.3} 300 500 190`; return <g key={h.id}><path d={p} className="duct" />{h.turned && <><path d={p} className="beam glow" pathLength="100" /><path d={p} className="beam" pathLength="100" /><path d={p} className="beam pulse" pathLength="100" /></>}</g>; })}
      <g transform="translate(500 178)"><circle r="150" className="halo" /><g className="cage"><circle r="122" fill="none" stroke="#57707a" strokeWidth="3" strokeDasharray="4 12" />{Array.from({ length: d.k }, (_, i) => <path key={i} d="M0 -112v-22" stroke={i < turned ? '#ffd27d' : '#3b525b'} strokeWidth="12" transform={`rotate(${(i - (d.k - 1) / 2) * (150 / d.k)})`} />)}</g>
        <circle r="78" fill="url(#ld-core)" className="corelight" /><g className="half a"><path d="M0 -96A96 96 0 0 0 0 96L-14 40 12 8-12 -30Z" fill="url(#ld-steel)" stroke="#071116" strokeWidth="3" /><path d="M-66 -40a78 78 0 0 0 0 80" stroke="#071116" strokeWidth="5" fill="none" /></g><g className="half b"><path d="M0 -96A96 96 0 0 1 0 96L-14 40 12 8-12 -30Z" fill="url(#ld-steel)" stroke="#071116" strokeWidth="3" /><path d="M66 -40a78 78 0 0 1 0 80" stroke="#071116" strokeWidth="5" fill="none" /></g></g>
    </svg>
    <div className="locks">{d.holders.map((h) => { const holding = live?.holding.includes(h.id) && !h.turned; return <div key={h.id} className={`lock3 ${h.turned ? 'on' : ''} ${h.refused ? 'no-key' : ''} ${holding ? 'holding' : ''}`}><svg viewBox="-40 -40 80 80" aria-hidden="true"><circle r="37" fill="url(#ld-steel)" stroke="#071116" strokeWidth="2" /><circle r="25" fill="#071318" stroke="#8ba0a7" strokeWidth="2" /><g className="bit"><path d="M0 -21c7 0 11 5 11 11 0 5-3 8-7 10V20H-4V0c-4-2-7-5-7-10 0-6 4-11 11-11z" fill={h.refused ? '#4a5a60' : h.turned ? '#ffd27d' : '#b98a45'} /></g>{h.refused && <path d="M-20 -20L20 20M20 -20L-20 20" stroke="#ff6a5e" strokeWidth="6" />}</svg>
      <span className={live?.here.includes(h.id) ? 'here' : ''}><Portrait name={h.codename} size={34} /><b>{h.id === d.me ? 'You' : h.codename}</b></span><small>{h.confirmed ? (h.confirmed.ok ? 'signed the order' : 'signature not valid') : h.refused ? 'refused' : h.turned ? 'key turned' : holding ? 'holding the key…' : live?.here.includes(h.id) ? 'at the console' : 'waiting'}</small></div>; })}</div>
  </div>;
}

/* The secret-sharing picture. Same method as Shamir, but with small ordinary
   numbers, so that it can be drawn. With k-1 points, every secret still fits. */
export function CurvePicture({ d }) {
  const [t, setT] = useState(0), turned = d.status === 'open' ? Math.max(d.k, d.holders.filter((h) => h.turned).length) : d.holders.filter((h) => h.turned).length, done = turned >= d.k;
  useEffect(() => { if (done) return; let raf, last = 0; const f = (n) => { raf = requestAnimationFrame(f); if (n - last > 45) { last = n; setT(n / 1000); } }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, [done]);
  const seed = Array.from(d.id).reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5), r = (i) => { const x = Math.sin(seed * 0.0007 + i * 12.9) * 43758.5; return x - Math.floor(x); };
  // fixed heights at x = 0..k-1 decide the whole curve
  const base = Array.from({ length: d.k }, (_, i) => [i, i === 0 ? 0.3 + r(0) * 0.45 : 0.18 + r(i) * 0.64]);
  const lag = (pts, x) => pts.reduce((s, [xi, yi], i) => s + yi * pts.reduce((m, [xj], j) => (j === i ? m : (m * (x - xj)) / (xi - xj)), 1), 0), all = d.holders.map((h, i) => ({ h, x: i + 1, y: lag(base, i + 1) }));
  const lo = Math.min(0, ...all.map((p) => p.y)), hi = Math.max(1, ...all.map((p) => p.y)), X = (x) => 70 + (x / (d.n + 0.35)) * 500, Y = (y) => 250 - ((y - lo) / (hi - lo)) * 205;
  const known = d.status === 'open' && !all.some((p) => p.h.turned) ? all.slice(0, d.k) : all.filter((p) => p.h.turned), free = Math.max(0, d.k - known.length);
  const curve = (pts) => Array.from({ length: 71 }, (_, i) => { const x = (i / 70) * (d.n + 0.2); return `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(lag(pts, x)).toFixed(1)}`; }).join('');
  const guesses = done ? [] : Array.from({ length: 5 }, (_, g) => [...known.map((p) => [p.x, p.y]), ...Array.from({ length: free }, (_, i) => (i === 0 ? [0, 0.5 + 0.46 * Math.sin(t * 0.7 + g * 1.26)] : [d.n + i, 0.5 + 0.4 * Math.sin(t * 0.5 + g * 2.1 + i)]))]);
  return <figure className="curve"><svg viewBox="0 0 620 300" role="img" aria-label={done ? 'The curve is complete and shows the secret' : `${known.length} points known, ${d.k} needed`}>
    <clipPath id="cv-clip"><rect x="60" y="20" width="530" height="246" /></clipPath><path d="M70 20V262M60 252H595" className="axis" />
    <g clipPath="url(#cv-clip)">{guesses.map((g, i) => <path key={i} d={curve(g)} className="guess" />)}{done && <path d={curve(base)} className="real" pathLength="100" />}</g>
    {guesses.map((g, i) => <text key={i} x="62" y={Y(lag(g, 0)) + 6} className="q">?</text>)}
    {all.map((p) => { const on = known.includes(p); return <g key={p.x}><circle cx={X(p.x)} cy={on ? Y(p.y) : 252} r={on ? 8 : 4} className={on ? 'pt on' : 'pt'} /><text x={X(p.x)} y="284" className="nm">{p.h.id === d.me ? 'You' : p.h.codename}</text></g>; })}
    {done && <><circle cx={X(0)} cy={Y(base[0][1])} r="12" className="secret" /><text x={X(0) + 14} y={Y(base[0][1]) + 34} className="sec">The secret</text></>}
  </svg><figcaption>{done ? `${d.k} points allow only one curve. Where it meets the left line is the secret key.` : `${known.length} of ${d.k} points are known. Endless curves still fit, and each one gives a different secret.`} <small>Drawn with small numbers. The real one uses a 521-bit prime.</small></figcaption></figure>;
}

// One golden key breaks into pieces that fly to the holders.
export function KeySplit({ holders, onDone }) {
  const n = holders.length;
  useEffect(() => { const a = setTimeout(latch, 900), b = setTimeout(onDone, 3600); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  return <div className="split-scene" role="status" aria-label="The key is being split" onClick={onDone}><h2>Splitting the key</h2><div className="stage3">
    {holders.map((h, i) => { const x = (i - (n - 1) / 2) * Math.min(150, 760 / n); return <div key={h.id}><svg className="shard" viewBox="-50 -110 100 220" style={{ '--x': `${x}px`, '--r': `${(i % 2 ? 1 : -1) * (150 + i * 40)}deg`, clipPath: `polygon(0 ${(i / n) * 100 - (i ? 4 : 0)}%,100% ${(i / n) * 100 + 4}%,100% ${((i + 1) / n) * 100 - 4}%,0 ${((i + 1) / n) * 100 + (i < n - 1 ? 4 : 0)}%)` }}><path d="M0 -104c25 0 42 18 42 41 0 21-13 34-28 40V74h22v14H14v10H-14V-23c-15-6-28-19-28-40 0-23 17-41 42-41z" fill="#f0b95b" stroke="#fff0c4" strokeWidth="3" /><circle cy="-64" r="16" fill="#04141a" /></svg><span className="target" style={{ '--x': `${x}px` }}><Portrait name={h.codename} size={64} /><b>{h.codename}</b></span></div>; })}
    <i className="burst" /></div></div>;
}
