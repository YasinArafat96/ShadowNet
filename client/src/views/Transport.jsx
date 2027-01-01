/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 20  ·  TRANSPORT  ·  departure board, ticket and passport         ║
   ║  The rules are in shared/travel.js. The server checks all of them again. ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useMemo, useRef, useState } from 'react';
import { sha256Hex } from '../../../shared/crypto/index.js';
import { SECTORS } from '../../../shared/sectors.js';
import { AIRPORT, CAPITALS, MEALS, WAYS, cabin, distance, fare, minutes, seatKind } from '../../../shared/travel.js';
import { api } from '../lib/api.js';
import Globe from '../lib/Globe.jsx';
import SafeInput from '../lib/SafeInput.jsx';
import { chime, key as beep, tick } from '../lib/sound.js';
import { Field, State, useAction, useLoad } from '../lib/ui.jsx';
import Flight from './Flight.jsx';

const wide = innerWidth > 1080, NAMES = [['Elena', 'Marcus', 'Ines', 'Viktor', 'Clara', 'Tomas', 'Nadia', 'Hugo', 'Mira', 'Felix'], ['Marsh', 'Keller', 'Duarte', 'Lang', 'Novak', 'Vale', 'Brandt', 'Costa', 'Winter', 'Archer']], alias = () => NAMES.map((l) => l[Math.floor(Math.random() * l.length)]).join(' ');
export const time = (m) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
const money = (n) => (n ? `$${n.toLocaleString('en-US')}` : 'Free');
const middle = (a, b) => { const v = ([la, lo]) => { const x = (la * Math.PI) / 180, y = (lo * Math.PI) / 180; return [Math.cos(x) * Math.cos(y), Math.cos(x) * Math.sin(y), Math.sin(x)]; }, p = v(a), q = v(b), s = p.map((x, i) => x + q[i]), l = Math.hypot(...s) || 1; return [(Math.asin(s[2] / l) * 180) / Math.PI, (Math.atan2(s[1], s[0]) * 180) / Math.PI]; };

export default function Transport(p) {
  const load = useLoad('/transport');
  return <div className="page travel"><header><h1>Transport</h1><p className="muted">Order a ticket under a cover name and fly. Your station changes when you land.</p></header><State load={load}>{(d) => <Terminal d={d} reload={load.reload} {...p} />}</State></div>;
}

function Terminal({ d, reload, me, go, ops, target, refreshMe, refreshOps }) {
  const first = target?.to && target.to !== d.here ? target.to : null, [to, setTo] = useState(d.ticket?.to ?? first), [ticket, setTicket] = useState(d.ticket), [fresh, setFresh] = useState(false), [air, setAir] = useState(d.ticket?.status === 'flying' ? d.ticket : null), act = useAction(), panel = useRef();
  const here = d.here, chosen = ticket?.to ?? to, look = useMemo(() => (chosen ? { at: middle(SECTORS[here], SECTORS[chosen]), zoom: 1 } : { at: SECTORS[here], zoom: 1.15 }), [here, chosen]);
  const cities = useMemo(() => Object.entries(SECTORS).map(([sector, at]) => ({ sector, at, ...((sector === here || sector === chosen) && { agents: 1, threat: sector === here ? 'green' : 'amber' }) })), [here, chosen]);
  const choose = (city) => { if (ticket || city === here) return; beep(); setTo(city); if (!wide) panel.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const cancel = () => act.run(async () => { await api.del(`/transport/${ticket.id}`); setTicket(null); setTo(null); await reload(); });
  const board = () => act.run(async () => { const t = await api.post(`/transport/${ticket.id}/board`); chime(); setAir(t); });
  const landed = async () => { await Promise.all([refreshMe(), refreshOps()]); };
  const leave = async (next) => { await reload(); setTicket(null); setTo(null); setAir(null); if (next === 'brief') go('missions', { brief: true }); else if (next) go('situation', { city: next }); }, job = ops?.job;
  return <>
    {job && job.city !== here && !ticket && to !== job.city && <div className="tr-job"><p><strong>{job.name}</strong> Your mission is in {job.city}.</p><button className="go" onClick={() => choose(job.city)}>Choose {job.city}</button></div>}
    <div className="tr-main">
      <section className="tr-globe"><Globe stations={cities} posture={ops?.posture} look={look} routes={chosen ? [{ from: SECTORS[here], to: SECTORS[chosen] }] : []} onPick={ticket ? undefined : choose} scale={0.4} start={SECTORS[here][1]} />
        <div className="tr-here"><small>You are in</small><strong>{here}</strong>{chosen && <span>{AIRPORT[here]} to {AIRPORT[chosen]}, {distance(here, chosen).toLocaleString()} km</span>}</div></section>
      <section className="tr-panel" ref={panel}>{ticket ? <Issued t={ticket} fresh={fresh} busy={act.busy} message={act.message} onBoard={board} onCancel={cancel} /> : to ? <Prefer key={to} from={here} to={to} onBack={() => setTo(null)} onTicket={(t) => { setFresh(true); setTicket(t); requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start' })); }} /> : <Board here={here} onPick={choose} />}</section>
    </div>
    <Passport past={d.past} />
    {air && <Flight t={air} job={job} posture={ops?.posture} onLanded={landed} onLeave={leave} />}
  </>;
}

/* STEP 1: the departure board */
function Board({ here, onPick }) {
  const [all, setAll] = useState(false), [find, setFind] = useState(''), rows = Object.keys(SECTORS).filter((c) => c !== here && (all || find || CAPITALS.has(c)) && `${c} ${AIRPORT[c]}`.toLowerCase().includes(find.trim().toLowerCase()));
  return <><div className="tr-head"><h2>Where to?</h2><div className="kinds" role="radiogroup" aria-label="Cities"><button role="radio" aria-checked={!all} onClick={() => setAll(false)}>Capitals</button><button role="radio" aria-checked={all} onClick={() => setAll(true)}>All cities</button></div></div>
    <input id="tr-find" type="search" autoComplete="off" aria-label="Find a city" placeholder="Find a city or airport code" value={find} onChange={(e) => setFind(e.target.value)} />
    <ul className="flap" aria-label="Departures">{rows.map((c, i) => { const km = distance(here, c); return <li key={c}><button onClick={() => onPick(c)}><b>{Array.from(AIRPORT[c], (x, k) => <i key={k} style={{ '--d': `${Math.min(i, 14) * 45 + k * 60}ms` }}>{x}</i>)}</b><strong>{c}</strong><span>{time(minutes(km, 'economy'))}</span></button></li>; })}{!rows.length && <li className="none">No city with that name.</li>}</ul><small>You can also click a city on the globe.</small></>;
}

/* STEP 2: how, where to sit, what to eat, and under which name */
function Prefer({ from, to, onBack, onTicket }) {
  const km = distance(from, to), [f, setF] = useState({ way: 'economy', seat: '', meal: MEALS[0], cover: alias() }), act = useAction(), rows = cabin(from, to, f.way), w = WAYS[f.way];
  const order = (e) => { e.preventDefault(); act.run(async () => { if (w.rows && !f.seat) throw new Error('Choose a seat first.'); if (!f.cover.trim()) throw new Error('Enter the name for the passport.'); onTicket(await api.post('/transport', { ...f, to })); }); };
  return <form className="tr-prefer" noValidate onSubmit={order}><div><button type="button" className="link" onClick={onBack}>Choose another city</button></div>
    <div className="tr-route"><div><b>{AIRPORT[from]}</b><span>{from}</span></div><svg viewBox="0 0 120 24" aria-hidden="true"><path d="M2 12H118" /><path className="fly" d="M74 12l-8-2-7-8h-4l3 8-9-.4-3-3.6h-3l1.5 6-1.5 6h3l3-3.6 9-.4-3 8h4l7-8z" /></svg><div><b>{AIRPORT[to]}</b><span>{to}</span></div></div>
    <fieldset className="tr-ways"><legend>How do you want to travel?</legend>{Object.entries(WAYS).map(([k, x]) => <button type="button" key={k} aria-pressed={f.way === k} onClick={() => setF({ ...f, way: k, seat: '' })}><strong>{x.name}</strong><small>{x.text}</small><span>{time(minutes(km, k))}<b>{money(fare(km, k))}</b></span></button>)}</fieldset>
    {w.rows ? <fieldset className="cabin"><legend>Seat{f.seat ? ` ${f.seat}, ${seatKind(f.way, f.seat).toLowerCase()}` : ''}</legend><div className={`tube ${f.way}`}>{rows.map((r, i) => <div key={i} className="seatrow"><small>{w.rows[0] + i}</small>{r.map((s, k) => (s ? <button type="button" key={s.id} disabled={s.sold} aria-pressed={f.seat === s.id} aria-label={`Seat ${s.id}, ${seatKind(f.way, s.id).toLowerCase()}${s.sold ? ', taken' : ''}`} onClick={() => { tick(); setF({ ...f, seat: s.id }); }}>{s.id.slice(-1)}</button> : <i key={k} />))}</div>)}</div></fieldset> : <p className="tr-crate">There are no seats in the cargo hold. You travel between the crates, with a blanket and a flask of tea.</p>}
    <div className="pair"><Field label="Meal"><select id="tr-meal" value={f.meal} onChange={(e) => setF({ ...f, meal: e.target.value })}>{MEALS.map((m) => <option key={m}>{m}</option>)}</select></Field><div className="tr-name"><SafeInput id="tr-cover" label="Name in the passport" maxLength={40} required value={f.cover} onChange={(cover) => setF((x) => ({ ...x, cover }))} /><button type="button" onClick={() => setF({ ...f, cover: alias() })}>New identity</button></div></div>
    {act.message}<div className="tr-pay"><strong>{money(fare(km, f.way))}</strong><button className="go" disabled={act.busy}>{act.busy ? 'Printing…' : 'Order the ticket'}</button></div></form>;
}

/* STEP 3: the boarding pass comes out of the printer */
export function Pass({ t }) {
  let x = 0; const bars = Array.from(sha256Hex(t.id).slice(0, 52), (c, i) => { const w = 1 + (parseInt(c, 16) % 4), at = x; x += w; return i % 2 ? null : <rect key={i} x={at} width={w} height="10" />; });
  return <article className={`pass ${t.way}`} aria-label="Boarding pass"><div className="pass-main"><div className="pass-top"><strong>Boarding pass</strong><span>{WAYS[t.way].name}</span></div>
    <div className="pass-route"><div><b>{AIRPORT[t.from]}</b><small>{t.from}</small></div><i aria-hidden="true">✈</i><div><b>{AIRPORT[t.to]}</b><small>{t.to}</small></div></div>
    <dl><div><dt>Passenger</dt><dd>{t.cover}</dd></div><div><dt>Flight</dt><dd>{t.flight}</dd></div><div><dt>Gate</dt><dd>{t.gate}</dd></div><div><dt>Seat</dt><dd>{t.seat}</dd></div><div><dt>Meal</dt><dd>{t.meal}</dd></div><div><dt>Boarding</dt><dd>Now</dd></div></dl></div>
    <div className="pass-stub"><b>{AIRPORT[t.to]}</b><small>Seat</small><strong>{t.seat}</strong><svg viewBox={`0 0 ${x} 10`} preserveAspectRatio="none" aria-hidden="true">{bars}</svg><small>{t.code}</small></div></article>;
}
function Issued({ t, fresh, busy, message, onBoard, onCancel }) {
  useEffect(() => { if (!fresh) return; let n = 0; const s = setInterval(() => { tick(); if (++n > 9) clearInterval(s); }, 170); return () => clearInterval(s); }, [fresh]);
  return <div className="tr-issued"><div className="tr-head"><h2>Your ticket is ready</h2></div><div className={`printer ${fresh ? 'printing' : ''}`}><i className="slot" /><div className="paperway"><Pass t={t} /></div></div>
    <p className="muted">{t.km.toLocaleString()} km, {time(t.minutes)}. The ticket is encrypted with ElGamal and signed with your ECDSA key. The gate checks the signature.</p>{message}<div className="row"><button className="go big" disabled={busy} onClick={onBoard}>{busy ? 'Checking the ticket…' : 'Board the plane'}</button><button disabled={busy} onClick={onCancel}>Cancel the ticket</button></div></div>;
}

/* The passport: one stamp for each landing */
const INK = ['#1e5b8c', '#8a1f3d', '#1f6b45', '#5b3a86', '#8c4a12'];
export function Stamp({ city, at, n = 0 }) {
  const d = new Date(at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }), id = `st-${city.replace(/\W/g, '')}-${n}`, h = Array.from(city).reduce((x, c) => x * 31 + c.charCodeAt(0) >>> 0, 7);
  return <svg className="stamp5" viewBox="0 0 200 200" style={{ '--ink': INK[h % 5], '--r': `${(h % 34) - 17}deg` }} role="img" aria-label={`${city}, ${d}`}><defs><path id={id} d="M100 100m-70 0a70 70 0 1 1 140 0a70 70 0 1 1 -140 0" /></defs>{h % 2 ? <circle cx="100" cy="100" r="92" /> : <rect x="10" y="10" width="180" height="180" rx="22" />}<circle cx="100" cy="100" r="56" className="thin" /><text className="ring5"><textPath href={`#${id}`} startOffset="4%">ARRIVAL · {city.toUpperCase()} · PASSPORT CONTROL</textPath></text><text x="100" y="98" className="code5">{AIRPORT[city]}</text><text x="100" y="124" className="date5">{d}</text></svg>;
}
function Passport({ past }) {
  return <section className="passport"><div className="tr-head"><h2>Passport</h2>{past.length > 0 && <p>{past.length} {past.length === 1 ? 'flight' : 'flights'}, {past.reduce((n, t) => n + t.km, 0).toLocaleString()} km, {new Set(past.map((t) => t.to)).size} {new Set(past.map((t) => t.to)).size === 1 ? 'city' : 'cities'}</p>}</div>{past.length ? <ul>{past.map((t, i) => <li key={t.id}><Stamp city={t.to} at={t.arrivedAt} n={i} /></li>)}</ul> : <p className="muted">No stamps yet. The first one comes with your first landing.</p>}</section>;
}
