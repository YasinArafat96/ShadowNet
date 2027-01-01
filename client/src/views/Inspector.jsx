/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 4  ·  LIVE CRYPTOGRAPHIC INSPECTOR DRAWER  ·  browser half      ║
   ║  Shows the real numbers of each step: RSA moduli and exponents, ElGamal  ║
   ║  ephemeral values, ciphertext, salts and HMAC results.                   ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useRef, useState } from 'react';
import { on } from '../lib/api.js';
import { Hex } from '../lib/ui.jsx';

export default function Inspector() {
  const [open, setOpen] = useState(false), [log, setLog] = useState([]), list = useRef();
  useEffect(() => on('trace', (t) => setLog((l) => [{ ...t, id: Math.random() }, ...l].slice(0, 14))), []);
  useEffect(() => { list.current?.scrollTo(0, 0); }, [log[0]?.id]);
  useEffect(() => { const f = (e) => e.key === 'Escape' && setOpen(false); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  const steps = log.reduce((n, t) => n + t.steps.length, 0);
  if (!open) return <button className="inspect-tab" onClick={() => setOpen(true)}>Crypto inspector{steps ? ` (${steps})` : ''}</button>;
  return <aside className="inspect" aria-label="Live cryptographic inspector">
    <header>
      <div className="row between"><h2>Crypto inspector</h2><button onClick={() => setOpen(false)}>Close</button></div>
      <p className="small">Real values from the last requests, in hexadecimal. Lab mode only.</p>
    </header>
    <ol ref={list}>
      {!log.length && <li className="req muted">Do something that uses encryption, such as signing in or sending a dispatch.</li>}
      {log.map((t) => <li key={t.id}>
        <div className="req">{t.label} <small>{t.where}, {new Date(t.at).toLocaleTimeString()}</small></div>
        {t.steps.map((s, i) => <div className="step" key={i} style={{ animationDelay: `${Math.min(i, 20) * 90}ms` }}>
          <strong>{s.alg}</strong>{s.title}
          <dl>{Object.entries(s.data).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{k === 'status' ? <b className={/TAMP|INVALID/.test(v) ? 'no' : 'ok'}>{v}</b> : <Hex v={v} max={260} />}</dd></div>)}</dl>
        </div>)}
      </li>)}
    </ol>
  </aside>;
}
