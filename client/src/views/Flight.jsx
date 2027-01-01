/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 20  ·  THE FLIGHT                                                 ║
   ║  The plane follows the real shortest way (great circle) over the globe.  ║
   ║  When it lands, the server changes the agent's encrypted location.       ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useMemo, useRef, useState } from 'react';
import { SECTORS } from '../../../shared/sectors.js';
import { AIRPORT, WAYS } from '../../../shared/travel.js';
import { api } from '../lib/api.js';
import Globe from '../lib/Globe.jsx';
import { isStill } from '../lib/motion.js';
import { chime, engine, isQuiet, setQuiet, thud } from '../lib/sound.js';
import { Stamp } from './Transport.jsx';

const smooth = (t) => t * t * (3 - 2 * t);
const PHASE = [[0.06, 'Doors closed. Ready for take-off'], [0.2, 'Climbing'], [0.78, 'Cruising'], [0.95, 'Descending'], [1.01, 'Landing']];
export default function Flight({ t, posture, job, onLanded, onLeave }) {
  const box = useRef(), flight = useMemo(() => { const ms = isStill() ? 1200 : t.ms; return { from: SECTORS[t.from], to: SECTORS[t.to], way: t.way, ms, from0: performance.now() - Math.min(t.elapsed ?? 0, ms) }; }, [t.id]);
  const [run, setRun] = useState(0), [state, setState] = useState('air'), [error, setError] = useState(''), [mute, setMute] = useState(isQuiet), stop = useRef(() => {}), once = useRef(false);
  const land = async () => { if (once.current) return; once.current = true; setError(''); setState('taxi'); stop.current(); try { const r = await api.post(`/transport/${t.id}/arrive`); await onLanded(); setState('there'); chime(); setTimeout(thud, 900); return r; } catch (e) { once.current = false; setError(e.message); setState('stuck'); } };
  useEffect(() => { box.current?.focus(); const y = document.body.style.overflow; document.body.style.overflow = 'hidden'; stop.current = engine(); const timer = setInterval(() => { const p = Math.min(1, (performance.now() - flight.from0) / flight.ms); setRun(p); if (p >= 1) { clearInterval(timer); land(); } }, 100); return () => { clearInterval(timer); stop.current(); document.body.style.overflow = y; }; }, []);
  const skip = () => { flight.from0 = performance.now() - flight.ms; }, k = run < 0.06 ? 0 : run > 0.95 ? 1 : smooth((run - 0.06) / 0.89), high = Math.min(1, Math.sin(Math.PI * k) * 2.6), left = Math.round(t.km * (1 - k));
  const cities = useMemo(() => [t.from, t.to].map((sector, i) => ({ sector, at: SECTORS[sector], agents: 1, threat: i ? 'amber' : 'green' })), [t.id]);
  return <div className={`flight ${state}`} role="dialog" aria-modal="true" aria-label={`Flight from ${t.from} to ${t.to}`} tabIndex={-1} ref={box}>
    <Globe flight={flight} stations={cities} posture={posture} scale={0.4} start={SECTORS[t.from][1]} /><i className="clouds" style={{ opacity: Math.max(0, 1 - Math.abs(run - 0.13) * 11) }} aria-hidden="true" /><i className="clouds two" style={{ opacity: Math.max(0, 1 - Math.abs(run - 0.84) * 11) }} aria-hidden="true" />
    {state !== 'there' ? <><div className="fl-top"><div><b>{AIRPORT[t.from]}</b><span>{t.from}</span></div><div className="fl-bar" role="progressbar" aria-label="Flight progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(k * 100)}><i style={{ width: `${k * 100}%` }} /><em style={{ left: `${k * 100}%` }}>✈</em></div><div><b>{AIRPORT[t.to]}</b><span>{t.to}</span></div></div>
      <div className="fl-low"><p role="status">{state === 'taxi' ? 'Touchdown. Passport control…' : error || PHASE.find(([p]) => run < p)?.[1]}</p><dl><div><dt>Altitude</dt><dd>{(Math.round((high * (t.way === 'jet' ? 43000 : t.way === 'cargo' ? 29000 : 37000)) / 100) * 100).toLocaleString()} <small>ft</small></dd></div><div><dt>Speed</dt><dd>{Math.round(run < 0.02 || run > 0.985 ? 0 : 260 + (WAYS[t.way].speed - 260) * high)} <small>km/h</small></dd></div><div><dt>Still to go</dt><dd>{left.toLocaleString()} <small>km</small></dd></div><div><dt>Seat</dt><dd>{t.seat}</dd></div></dl>
        <div className="row"><button onClick={() => { setQuiet(!mute); setMute(!mute); if (!mute) stop.current(); else if (state === 'air') stop.current = engine(); }}>{mute ? 'Sound is off' : 'Sound is on'}</button>{state === 'air' && <button onClick={skip}>Skip to landing</button>}{state === 'stuck' && <button className="go" onClick={land}>Try to land again</button>}</div></div></>
      : <div className="welcome"><p>{t.cover}, welcome to</p><h1>{t.to}</h1><Stamp city={t.to} at={Date.now()} n="now" /><p className="muted">Your station is now {t.to}. The change was encrypted with RSA and saved.</p><div className="row">{job?.city === t.to && <button className="go" autoFocus onClick={() => onLeave('brief')}>Go to your {job.status === 'accepted' ? 'briefing' : 'mission'}</button>}<button className={job?.city === t.to ? '' : 'go'} onClick={() => onLeave(t.to)}>Open the city map</button><button onClick={() => onLeave()}>Back to the terminal</button></div></div>}
  </div>;
}
