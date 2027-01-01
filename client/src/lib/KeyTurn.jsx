// The big lock. Drag the key clockwise: it is heavy, it clicks, and it springs
// back when released too early. With the keyboard, hold the right arrow key.
import { useEffect, useRef, useState } from 'react';
import { latch, tick } from './sound.js';

const FULL = 110;
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

export default function KeyTurn({ turned, busy, disabled, urgent, onHold, onTurn }) {
  const [angle, setAngle] = useState(turned ? FULL : 0), [held, setHeld] = useState(false), box = useRef(), drag = useRef(null), now = useRef(0), sent = useRef(false);
  useEffect(() => { now.current = turned ? FULL : 0; setAngle(now.current); sent.current = turned; }, [turned]);
  const set = (a) => { a = Math.max(0, Math.min(FULL, a)); if (Math.floor(a / 14) !== Math.floor(now.current / 14)) tick(); now.current = a; setAngle(a); if (a >= FULL && !sent.current) { sent.current = true; drag.current = null; setHeld(false); latch(); Promise.resolve(onTurn()).then((ok) => { if (!ok) { sent.current = false; now.current = 0; setAngle(0); } }); } };
  const at = (e) => { const r = box.current.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI; };
  const down = (e) => { if (busy || disabled || sent.current) return; drag.current = at(e); setHeld(true); onHold(true); e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (drag.current === null) return; const a = at(e), d = wrap(a - drag.current); drag.current = a; set(now.current + d * (0.86 - (now.current / FULL) * 0.3)); }; // gets heavier near the end
  const up = () => { if (drag.current === null && !held) return; drag.current = null; setHeld(false); onHold(false); if (!sent.current) { now.current = 0; setAngle(0); } };
  const key = (e) => { if (e.key !== 'ArrowRight' && e.key !== 'Enter') return; e.preventDefault(); if (busy || disabled || sent.current) return; if (!held) { setHeld(true); onHold(true); } set(now.current + 7); };
  const k = angle / FULL;
  return <div className={`keyturn ${held ? 'held' : ''} ${turned ? 'done' : ''} ${urgent ? 'urgent' : ''}`} ref={box}>
    <svg viewBox="-120 -120 240 240" role="slider" tabIndex={disabled ? -1 : 0} aria-label="Your key. Hold the right arrow key to turn it." aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(k * 100)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} onKeyUp={up}>
      <defs>
        <radialGradient id="kt-plate" cx="35%" cy="28%"><stop offset="0" stopColor="#8fa6ad" /><stop offset=".55" stopColor="#3c5159" /><stop offset="1" stopColor="#14232a" /></radialGradient>
        <linearGradient id="kt-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1c9" /><stop offset=".35" stopColor="#e6ad4c" /><stop offset=".7" stopColor="#8a5715" /><stop offset="1" stopColor="#efc272" /></linearGradient>
      </defs>
      <circle r="116" fill="url(#kt-plate)" stroke="#0a1418" strokeWidth="3" />{[45, 135, 225, 315].map((a) => <g key={a} transform={`rotate(${a}) translate(0 -103)`}><circle r="7" fill="#1a2a30" stroke="#93a8ae" /><path d="M-4 0H4" stroke="#93a8ae" strokeWidth="2" /></g>)}
      <circle r="90" className="kt-track" /><path d="M0 -90A90 90 0 0 1 84.6 30.8" className="kt-goal" /><circle r="90" className="kt-fill" pathLength="360" strokeDasharray={`${angle} 360`} transform="rotate(-90)" />
      <text x="0" y="-97" className="kt-word">Safe</text><text x="96" y="46" className="kt-word">Open</text>
      <circle r="70" fill="#0a161b" stroke="#a9bdc3" strokeWidth="3" /><circle r="56" fill="url(#kt-plate)" />
      <g className="kt-key" style={{ transform: `rotate(${angle}deg)` }}><ellipse cx="4" cy="7" rx="20" ry="52" fill="#0007" /><rect x="-7" y="-10" width="14" height="44" rx="3" fill="#6d4310" />
        <path d="M0 -74c17 0 28 12 28 27 0 14-9 22-19 26v22H-9v-22c-10-4-19-12-19-26 0-15 11-27 28-27z" fill="url(#kt-brass)" stroke="#5b370b" strokeWidth="2" /><circle cy="-49" r="11" fill="#14232a" stroke="#5b370b" strokeWidth="2" /><path d="M-19 -58c3-6 9-9 15-10" stroke="#fff8e2" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".8" /><circle r="13" fill="url(#kt-brass)" stroke="#5b370b" strokeWidth="2" /></g>
    </svg></div>;
}
