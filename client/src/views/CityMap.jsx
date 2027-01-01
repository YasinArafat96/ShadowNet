/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 10  ·  CITY MISSION MAP  ·  opens from a station on the globe     ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { isStill } from '../lib/motion.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { CITIES, paintCity, placeNear, roads } from '../lib/cities.js';
import { Portrait } from '../lib/Scene.jsx';
import useCamera from '../lib/useCamera.js';
import { Field, useAction, useLoad } from '../lib/ui.jsx';

const GROUPS = [['ongoing', 'Happening now'], ['upcoming', 'Coming up'], ['finished', 'Recently finished']];
const span = (ms) => { const h = Math.abs(ms) / 3600e3; return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h)} ${Math.round(h) === 1 ? 'hour' : 'hours'}` : `${Math.round(h / 24)} days`; };
const when = (m) => { const now = Date.now(); return m.state === 'upcoming' ? `Starts in ${span(m.startsAt - now)}` : m.state === 'finished' ? `${m.outcome === 'failed' ? 'Failed' : 'Successful'}, ended ${span(now - m.closedAt)} ago` : m.endsAt > now ? `Started ${span(now - m.startsAt)} ago, ${span(m.endsAt - now)} left` : `Late by ${span(now - m.endsAt)}`; };
const Mark = ({ state, failed }) => <svg viewBox="0 0 40 40" className={`mark ${state} ${failed ? 'failed' : ''}`} aria-hidden="true">{state === 'ongoing' ? <path d="M20 5l15 15-15 15L5 20z" /> : state === 'upcoming' ? <><circle cx="20" cy="20" r="13" /><path d="M20 12v8l6 4" /></> : <><circle cx="20" cy="20" r="14" /><path d={failed ? 'M14 14l12 12M26 14L14 26' : 'M13 20l5 6 9-11'} /></>}</svg>;

export default function CityMap({ city, me, first, go, onClose }) {
  const load = useLoad(`/missions/${city}`), drops = useLoad('/drops'), [sel, setSel] = useState(null), [draft, setDraft] = useState(null), cv = useRef(), view = useRef(), plane = useRef(), cam = useCamera(view, plane), act = useAction(), still = isStill();
  const main = useMemo(() => roads(CITIES[city]), [city]), all = load.data ?? [], picked = all.find((m) => m.id === sel), handler = me.role === 'handler';
  useEffect(() => { paintCity(cv.current, city); }, [city]);
  useEffect(() => { const f = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose]);
  const place = (e) => { if (!draft) return; const r = cv.current.getBoundingClientRect(); setDraft({ ...draft, x: Math.round(((e.clientX - r.left) / r.width) * 1000), y: Math.round(((e.clientY - r.top) / r.height) * 620) }); };
  const choose = (m) => { setDraft(null); setSel(m.id); cam.flyTo(m.x / 10, m.y / 6.2); };
  // Opened from a dispatch: fly straight to its mission.
  useEffect(() => { const m = first && load.data?.find((x) => x.id === first && x.name); if (m) choose(m); }, [!!load.data]);
  const change = (action, outcome) => act.run(async () => { await api.post(`/missions/${picked.id}/change`, { action, outcome }); await load.reload(); });

  return <div className="city" role="dialog" aria-modal="true" aria-label={`${city} mission map`}>
    <div ref={view} className={`ground ${draft ? 'placing' : ''}`}>
      <div className="plane" ref={plane}>
        <canvas ref={cv} onClick={place} />
        <svg viewBox="0 0 1000 620" className="over">
          {!still && main.flatMap(([a, b, c, d], i) => [0, 1].map((k) => <circle key={`${i}${k}`} r="2.6" fill={k ? '#ff7b6b' : '#fff7dc'}><animateMotion dur={`${5 + ((i * 3 + k * 2) % 6)}s`} begin={`${-i * 1.3 - k}s`} repeatCount="indefinite" path={k ? `M${a} ${b}L${c} ${d}` : `M${c} ${d}L${a} ${b}`} /></circle>))}
          {CITIES[city].places.map(([n, x, y]) => <text key={n} x={x} y={y}>{n}</text>)}
        </svg>
        {all.filter((m) => m.name).map((m) => <button key={m.id} className={`pin ${m.state} ${sel === m.id ? 'on' : ''}`} style={{ left: `${m.x / 10}%`, top: `${m.y / 6.2}%` }} onClick={() => choose(m)} aria-label={`${m.name}, ${GROUPS.find(([k]) => k === m.state)[1]}`}><Mark state={m.state} failed={m.outcome === 'failed'} /><span>{m.name}</span></button>)}
        {/* EXTRA 18: pictures that wait in this city */}
        {(drops.data ?? []).filter((d) => d.sector === city && d.status === 'waiting').map((d) => <button key={d.id} className={`pin photo ${d.sent ? '' : 'on'}`} style={{ left: `${d.x / 10}%`, top: `${d.y / 6.2}%` }} onClick={() => go('imagedrop', d.sent ? null : { open: d.id })} aria-label={d.sent ? `Picture for ${d.person}` : `Collect the picture from ${d.person}`}><svg viewBox="0 0 40 40" className="mark" aria-hidden="true"><path d="M6 8h28v24H6zM9 28l8-9 6 6 4-4 6 7M27 15h.1" /></svg><span>{d.sent ? `Picture for ${d.person}` : `Picture from ${d.person}`}</span></button>)}
        {draft?.x != null && <i className="aim" style={{ left: `${draft.x / 10}%`, top: `${draft.y / 6.2}%` }} />}
      </div>
      <h1>{city}</h1>
      <div className="zoom"><button aria-label="Zoom in" onClick={() => cam.step(1.5)}>+</button><button aria-label="Zoom out" onClick={() => cam.step(1 / 1.5)}>−</button><button onClick={() => { setSel(null); cam.flyTo(50, 50, 1); }}>Whole city</button></div>
      <small className="sketch">Drag to move, scroll to zoom. Simplified sketch drawn on this device. Streets are not real, and no map service is contacted.</small>
    </div>
    <aside>
      <div className="row between"><strong className="tally">{load.data ? `${all.filter((m) => m.state === 'ongoing').length} active now` : 'Decrypting…'}</strong><button autoFocus onClick={onClose}>Back to the globe</button></div>
      {/* EXTRA 20 */}{city !== me.sector && <div><button onClick={() => go('transport', { to: city })}>Fly to {city}</button></div>}
      {load.error && <p className="error" role="alert">{load.error}</p>}
      {draft ? <Plan city={city} me={me} draft={draft} onCancel={() => setDraft(null)} onSaved={async (id) => { await load.reload(); setDraft(null); setSel(id); }} />
        : picked ? <article className="brief">
          <button className="link" onClick={() => setSel(null)}>All missions in {city}</button>
          <h2>{picked.name}</h2><p className={`tag ${picked.state}`}><Mark state={picked.state} failed={picked.outcome === 'failed'} />{when(picked)}</p>
          <div className="row"><Portrait name={picked.lead} size={56} /><div><strong>{picked.lead}</strong><br /><small>{picked.lead === 'Nobody yet' ? 'on offer to all agents,' : 'leads'} near {placeNear(city, picked.x, picked.y)}</small></div></div>
          {picked.brief ? <p className="body">{picked.brief}</p> : <div className="redact"><i /><i /><i /><small>Need to know. Only {picked.lead} and the handlers can read this briefing.</small></div>}
          <div><button onClick={() => go('dispatches', { write: { mission: { id: picked.id, name: picked.name, sector: city } } })}>Write a dispatch about it</button></div>
          {act.message}
          {handler && picked.state === 'upcoming' && <div><button className="go" disabled={act.busy} onClick={() => change('start')}>Start now</button></div>}
          {handler && picked.state === 'ongoing' && <div className="row"><button className="go" disabled={act.busy} onClick={() => change('finish', 'success')}>Close as successful</button><button disabled={act.busy} onClick={() => change('finish', 'failed')}>Close as failed</button></div>}
        </article> : <>
          {GROUPS.map(([k, title]) => { const list = all.filter((m) => m.state === k).sort((a, b) => (k === 'finished' ? b.closedAt - a.closedAt : a.startsAt - b.startsAt)); return <section key={k}><h3>{title}</h3>{list.length ? <ul className="mails">{list.map((m) => <li key={m.id}><button onClick={() => choose(m)}><Mark state={k} failed={m.outcome === 'failed'} /><span><strong>{m.name}</strong><small>{when(m)}</small></span></button></li>)}</ul> : load.data && <p className="muted">None in {city}.</p>}</section>; })}
          {all.some((m) => m.state === 'tampered') && <p className="error">A mission record failed its integrity check and is locked.</p>}
          {handler && <div><button className="go" onClick={() => { setSel(null); setDraft({}); }}>Plan a mission here</button></div>}
        </>}
    </aside>
  </div>;
}

function Plan({ city, me, draft, onCancel, onSaved }) {
  const people = useLoad('/contacts'), [f, setF] = useState({ name: '', brief: '', lead: '', inHours: 24, hours: 12 }), { busy, run, message } = useAction();
  const bind = (k) => ({ id: `mis-${k}`, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) }), set = draft.x != null;
  return <form className="form" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api.post('/missions', { ...f, sector: city, x: draft.x, y: draft.y }); await onSaved(r.id); }); }}>
    <h2>New mission</h2><p className={set ? 'note' : ''}>{set ? `Target set near ${placeNear(city, draft.x, draft.y)}. Click the map again to move it.` : 'First click the map to choose the place.'}</p>
    <Field label="Mission name"><input autoComplete="off" required maxLength={60} {...bind('name')} /></Field>
    <Field label="Briefing" hint="Only the leader and handlers can read this"><textarea required maxLength={1200} {...bind('brief')} /></Field>
    <Field label="Leader"><select required {...bind('lead')}><option value="">Choose a person</option><option value="offer">Offer it to all agents</option>{[{ id: me.id, codename: me.codename, sector: me.sector }, ...(people.data ?? [])].map((p) => <option key={p.id} value={p.id}>{p.codename}, {p.sector}</option>)}</select></Field>
    <div className="pair"><Field label="Starts"><select {...bind('inHours')}><option value={0}>Now</option><option value={6}>In 6 hours</option><option value={24}>Tomorrow</option><option value={72}>In 3 days</option><option value={168}>In a week</option></select></Field><Field label="Length"><select {...bind('hours')}><option value={3}>3 hours</option><option value={12}>12 hours</option><option value={48}>2 days</option><option value={168}>1 week</option></select></Field></div>
    {message}<div className="row"><button className="go" disabled={busy || !set}>{busy ? 'Encrypting…' : 'Plan mission'}</button><button type="button" onClick={onCancel}>Cancel</button></div>
  </form>;
}
