/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 4  ·  TWO-STEP AUTHENTICATION  ·  the combination dial      ║
   ║  The 6-digit email code is entered by turning a safe dial. This is only  ║
   ║  the input. The server still checks the code against its stored HMAC.    ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useRef, useState } from 'react';

const STEP = 36; // 10 digits around a full circle
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const under = (angle) => ((Math.round(-angle / STEP) % 10) + 10) % 10; // digit below the arrow

export default function Dial({ busy, onDigit, onBack }) {
  const [angle, setAngle] = useState(0), [held, setHeld] = useState(false), box = useRef(), drag = useRef(null), now = useRef(0), sound = useRef();
  const digit = under(angle);

  // A short metal click each time a new digit passes the arrow.
  const click = (low) => { try { const a = (sound.current ??= new AudioContext()), o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.type = 'square'; o.frequency.value = low ? 150 : 900; g.gain.setValueAtTime(low ? 0.12 : 0.035, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (low ? 0.14 : 0.03)); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.15); } catch { /* sound is optional */ } };
  const turn = (next) => { if (under(next) !== under(now.current)) click(); now.current = next; setAngle(next); };
  const snap = () => turn(Math.round(now.current / STEP) * STEP);
  const enter = (d = under(now.current)) => { if (busy) return; click(true); onDigit(String(d)); };

  const pointer = (e) => { const r = box.current.getBoundingClientRect(); return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI; };
  const down = (e) => { if (busy) return; drag.current = { last: pointer(e), moved: 0 }; setHeld(true); e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { const g = drag.current; if (!g) return; const p = pointer(e), d = wrap(p - g.last); g.last = p; g.moved += Math.abs(d); turn(now.current + d); };
  const up = (e) => {
    const g = drag.current; if (!g) return; drag.current = null; setHeld(false);
    // A tap on a digit brings that digit to the arrow.
    if (g.moved < 4 && e.type === 'pointerup') { const at = pointer(e) + 90, n = Math.round((at - now.current) / STEP); turn(now.current - wrap(n * STEP + now.current)); }
    snap();
  };
  const key = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') turn(now.current - STEP);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') turn(now.current + STEP);
    else if (e.key === 'Enter' || e.key === ' ') enter();
    else if (e.key === 'Backspace') onBack();
    else if (/^\d$/.test(e.key)) { turn(now.current - wrap(+e.key * STEP + now.current)); enter(+e.key); }
    else return;
    e.preventDefault();
  };

  return <div className={`dial ${held ? 'held' : ''}`} ref={box}>
    <svg viewBox="-100 -100 200 200" role="slider" tabIndex={0} aria-label="Combination dial. Arrow keys turn it, Enter locks a digit in." aria-valuemin={0} aria-valuemax={9} aria-valuenow={digit} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
      <defs><radialGradient id="dial-face" cx="35%" cy="28%"><stop offset="0" stopColor="#2f656c" /><stop offset=".6" stopColor="#123038" /><stop offset="1" stopColor="#071a20" /></radialGradient></defs>
      <circle r="96" className="rim" />
      <g className="turns" style={{ transform: `rotate(${angle}deg)` }}>
        <circle r="88" fill="url(#dial-face)" className="face" />
        {Array.from({ length: 100 }, (_, i) => <line key={i} y1="-87" y2={i % 10 ? -83 : -78} transform={`rotate(${i * 3.6})`} className={i % 10 ? 'tick' : 'tick big-tick'} />)}
        {Array.from({ length: 10 }, (_, i) => <text key={i} y="-59" transform={`rotate(${i * STEP})`} className={i === digit ? 'num hot' : 'num'}>{i}</text>)}
      </g>
      <g className="turns" style={{ transform: `rotate(${angle * -0.5}deg)` }}><circle r="48" className="inner" />{Array.from('SHADOWNETCIPHER').map((c, i) => <text key={i} y="-39" transform={`rotate(${i * 24})`} className="letter">{c}</text>)}</g>
      <path d="M0 -80L-7 -99H7Z" className="arrow" />
    </svg>
    <button type="button" className="core" disabled={busy} onClick={() => enter()} aria-label={`Lock in ${digit}`}><strong>{digit}</strong><span>Lock in</span></button>
  </div>;
}
