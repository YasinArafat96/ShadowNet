/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 21  ·  MISSIONS  ·  choose, travel, hear the briefing, do it      ║
   ║  The briefing and the answers stay on the server until they are allowed. ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useMemo, useRef, useState } from 'react';
import { SECTORS } from '../../../shared/sectors.js';
import { distance } from '../../../shared/travel.js';
import { api } from '../lib/api.js';
import { CITIES } from '../lib/cities.js';
import Globe from '../lib/Globe.jsx';
import { drawMap } from '../lib/mapThumb.js';
import { isStill } from '../lib/motion.js';
import { Portrait } from '../lib/Scene.jsx';
import { flatline, latch, scanned, thud, tick } from '../lib/sound.js';
import { Field, Hold, State, ago, useAction, useLoad } from '../lib/ui.jsx';
import Briefing from './Briefing.jsx';

const wait = (ms) => new Promise((r) => setTimeout(r, ms)), LEVEL = ['', 'Easy', 'Careful', 'Risky', 'Dangerous', 'Almost impossible'];
const Risk = ({ n }) => <span className="risk" role="img" aria-label={`Risk ${n} of 5, ${LEVEL[n]}`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}<b>{LEVEL[n]}</b></span>;
function Picture({ city }) { const cv = useRef(); useEffect(() => { const t = setTimeout(() => drawMap(cv.current, city), 30); return () => clearTimeout(t); }, [city]); return <canvas ref={cv} width="1000" height="620" aria-hidden="true" />; }

export default function Missions(p) {
  const [round, setRound] = useState(0), load = useLoad(`/field?round=${round}`);
  return <div className="page missions"><header><h1>Missions</h1><p className="muted">Choose an offer, fly to the city, and hear the briefing there.</p></header><State load={load}>{(d) => <><Rank d={d} />{d.active ? <Active key={d.active.id} d={d} reload={load.reload} {...p} /> : <Offers d={d} onMore={() => setRound(round + 1)} reload={load.reload} {...p} />}<Past done={d.done} /></>}</State></div>;
}
function Rank({ d }) {
  const part = d.next ? (d.points - d.next.from) / (d.next.at - d.next.from) : 1;
  return <section className="rank"><div><small>Rank</small><strong>{d.rank}</strong></div><div className="rankbar"><i style={{ width: `${part * 100}%` }} /></div><p>{d.points.toLocaleString()} points{d.next ? `, ${(d.next.at - d.points).toLocaleString()} more to become ${d.next.name}` : '. There is nothing above you'}</p></section>;
}

/* CHOOSE: files from different places in the world */
function Offers({ d, me, ops, reload, refreshOps, onMore }) {
  const [hot, setHot] = useState(d.offers[0]?.city), act = useAction(), refs = useRef({}), look = useMemo(() => (hot ? { at: SECTORS[hot], zoom: 1 } : null), [hot]);
  const marks = useMemo(() => [{ sector: d.here, at: SECTORS[d.here], agents: 1, threat: 'green' }, ...[...new Set(d.offers.map((o) => o.city))].filter((c) => c !== d.here).map((c) => ({ sector: c, at: SECTORS[c], agents: 1, threat: c === hot ? 'crimson' : 'amber' }))], [d, hot]);
  const take = (o) => act.run(async () => { await api.post('/field', { pool: o.pool, mission: o.mission }); latch(); await reload(); refreshOps(); window.scrollTo(0, 0); });
  return <><div className="tr-head"><h2>On offer</h2><button onClick={onMore}>Show me other offers</button></div>{act.message}
    <div className="tr-main"><section className="tr-globe"><Globe stations={marks} posture={ops?.posture} look={look} scale={0.4} start={SECTORS[d.here][1]} routes={hot && hot !== d.here ? [{ from: SECTORS[d.here], to: SECTORS[hot] }] : []} onPick={(c) => { if (d.offers.some((o) => o.city === c)) { setHot(c); refs.current[c]?.scrollIntoView({ block: 'center', behavior: isStill() ? 'auto' : 'smooth' }); } }} /><div className="tr-here"><small>You are in</small><strong>{d.here}</strong></div></section>
      <ul className="files3">{d.offers.map((o) => <li key={o.pool ?? o.mission} ref={(el) => { refs.current[o.city] = el; }} className={hot === o.city ? 'hot' : ''} onPointerEnter={() => setHot(o.city)} onFocus={() => setHot(o.city)}><Picture city={o.city} /><div className="file-in"><div className="file-top"><span>{o.city}{o.city === d.here ? ', where you are now' : `, ${distance(d.here, o.city).toLocaleString()} km`}</span><Risk n={o.risk} /></div><h3>{o.name}</h3><p>{o.tease}</p><div className="black5" role="img" aria-label="The briefing is hidden"><i /><i /><i /></div><div className="row between"><strong>{o.points} points</strong><button className="go" disabled={act.busy} onClick={() => take(o)}>Choose this mission</button></div></div></li>)}</ul></div></>;
}

/* THE CHOSEN MISSION: everything about it on one page */
function Active({ d, me, go, target, reload, refreshOps }) {
  const [a, setA] = useState(d.active), [tape, setTape] = useState(false), [end, setEnd] = useState(null), act = useAction(), began = useRef(false);
  const start = () => act.run(async () => { const r = await api.post(`/field/${a.id}/brief`); setA(r); setTape(true); refreshOps(); });
  useEffect(() => { if (target?.brief && a.here && a.status === 'accepted' && !began.current) { began.current = true; start(); } }, []);
  const back = () => act.run(async () => { await api.del(`/field/${a.id}`); await reload(); refreshOps(); });
  const briefed = a.status === 'briefed', stage = !briefed ? (a.here ? 2 : 1) : a.steps[a.step]?.kind === 'report' ? 4 : 3;
  if (end) return <Debrief end={end} onDone={async () => { setEnd(null); await reload(); refreshOps(); }} />;
  return <>
    <section className="ms-head"><Picture city={a.city} /><div><p>{a.city}</p><h2>{a.name}</h2><Risk n={a.risk} /><p>{a.tease}</p></div></section>
    <ol className="ms-path">{['Chosen', 'Travel', 'Briefing', 'Field work', 'Report'].map((x, i) => <li key={x} className={i < stage ? 'past' : i === stage ? 'now' : ''} aria-current={i === stage ? 'step' : undefined}><b>{i < stage ? '✓' : i + 1}</b>{x}</li>)}</ol>
    {act.message}
    {!briefed ? <section className="ms-locked"><svg viewBox="0 0 200 140" aria-hidden="true"><path className="fold" d="M8 26h64l14 16h106v90H8z" /><path className="fold2" d="M8 52h184v80H8z" /><circle cx="100" cy="92" r="22" className="waxy" /><path d="M92 90v-5a8 8 0 0 1 16 0v5M89 90h22v15H89z" className="lk" /></svg><div>{a.here ? <><h2>You are in {a.city}</h2><p>Somebody left a tape for you. Listen to it alone.</p><button className="go big" disabled={act.busy} onClick={start}>{act.busy ? 'Threading the tape…' : 'Start the briefing'}</button></> : <><h2>The briefing waits in {a.city}</h2><p>Nobody will tell you more here. The server opens the file only when you have landed in {a.city}.</p><button className="go big" onClick={() => go('transport', { to: a.city })}>Fly to {a.city}</button></>}</div></section>
      : <>{!a.here && <p className="error" role="alert">You left {a.city}. Go back there to continue. <button onClick={() => go('transport', { to: a.city })}>Fly to {a.city}</button></p>}<Work a={a} setA={setA} act={act} onEnd={setEnd} /><Details a={a} onTape={() => setTape(true)} onMap={() => go('situation', { city: a.city, mission: a.missionId })} /></>}
    <div><Hold ms={1200} disabled={act.busy} onDone={back}>Hold to give the mission back</Hold></div>
    {tape && <Briefing a={a} codename={me.codename} onClose={() => setTape(false)} />}
  </>;
}
function Details({ a, onTape, onMap }) {
  const b = a.briefing;
  return <article className="paper ms-paper"><div className="row between"><h2>Mission file: {a.name}</h2><div className="row"><button onClick={onTape}>Play the briefing again</button><button onClick={onMap}>Open the city map</button></div></div><dl><dt>Situation</dt><dd>{b.situation}</dd>{b.contact && <><dt>Contact</dt><dd>{b.contact.name}. {b.contact.look}. Waits in {b.meet}.</dd><dt>They say</dt><dd>“{b.contact.ask}”</dd><dt>You answer</dt><dd>“{b.contact.reply}”</dd></>}{b.target && <><dt>Target</dt><dd>{b.target.what[0].toUpperCase() + b.target.what.slice(1)} in {b.target.place}</dd></>}<dt>Orders</dt><dd>{b.orders}</dd></dl><h3>Steps</h3><ol className="todo">{a.steps.map((s, i) => <li key={i} className={i < a.step ? 'done' : i === a.step ? 'now' : ''}>{s.title}</li>)}</ol></article>;
}

/* FIELD WORK: the city map, and the step that comes next */
function Work({ a, setA, act, onEnd }) {
  const cv = useRef(), s = a.steps[a.step], walked = a.steps.slice(0, a.step).filter((x) => x.kind === 'walk').at(-1)?.to, [pos, setPos] = useState(walked ?? a.start), [moving, setMoving] = useState(false), route = [a.start, ...a.steps.filter((x) => x.to).map((x) => x.to)];
  useEffect(() => { drawMap(cv.current, a.city); }, [a.city]);
  const send = async (answer) => { const r = await api.post(`/field/${a.id}/step`, { kind: s.kind, answer }); if (r.finished) { thud(); onEnd(r); return r; } if (r.ok) { scanned(); setA(r.active); } else { flatline(); setA(r.active); } return r; };
  const walk = () => act.run(async () => { setMoving(true); const from = pos, ms = isStill() ? 10 : 2600, t0 = performance.now(); let beat = 0; await new Promise((ok) => { const f = () => { const t = Math.min(1, (performance.now() - t0) / ms), e = t * t * (3 - 2 * t); if (t * 9 > beat) { beat++; tick(); } setPos({ x: from.x + (s.to.x - from.x) * e, y: from.y + (s.to.y - from.y) * e }); t < 1 ? setTimeout(f, 30) : ok(); }; f(); }); setMoving(false); await send(); });
  return <section className="ms-work"><div className="ms-map"><canvas ref={cv} aria-hidden="true" /><svg viewBox="0 0 1000 620" role="img" aria-label={`Map of ${a.city}`}>{CITIES[a.city].places.map(([n, x, y]) => <text key={n} x={x} y={route.some((r) => r.name === n) ? y + 36 : y} className={route.some((r) => r.name === n) ? 'big5' : ''}>{n}</text>)}{s.to && <path className="trail" d={`M${pos.x} ${pos.y}L${s.to.x} ${s.to.y}`} />}{a.steps.map((x, i) => x.to && <g key={i} className={`goal ${i < a.step ? 'done' : i === a.step ? 'now' : ''}`} transform={`translate(${x.to.x} ${x.to.y - 30})`}><circle r="17" />{i === a.step && <circle r="17" className="ping" />}<text y="7">{i < a.step ? '✓' : a.steps.slice(0, i + 1).filter((q) => q.to).length}</text></g>)}<g className={`agent5 ${moving ? 'go5' : ''}`} transform={`translate(${pos.x} ${pos.y})`}><circle r="13" /><path d="M0-7a4 4 0 1 1 0 8a4 4 0 1 1 0-8M-7 9c1-8 13-8 14 0z" /></g></svg></div>
    <div className="ms-step" key={a.step}><small>Step {a.step + 1} of {a.steps.length}</small><h2>{s.title}</h2>
      {s.kind === 'walk' && <><p>{s.text}</p><div><button className="go big" disabled={act.busy || !a.here} onClick={walk}>{moving ? 'On the way…' : `Go to ${s.to.name}`}</button></div></>}
      {s.kind === 'phrase' && <Phrase s={s} send={send} act={act} />}
      {s.kind === 'safe' && <Lock s={s} send={send} act={act} />}
      {s.kind === 'report' && <Report s={s} send={send} act={act} />}
      {a.slips > 0 && <p className="muted">{a.slips} {a.slips === 1 ? 'mistake' : 'mistakes'} so far. Each one costs 25 points.</p>}</div></section>;
}
function Phrase({ s, send, act }) {
  const [bad, setBad] = useState([]);
  return <><div className="talk5"><Portrait name={s.contact} size={92} /><blockquote>“{s.ask}”</blockquote></div><p>Choose your answer. The correct one was in the briefing.</p><div className="lines5">{s.lines.map((x) => <button key={x} disabled={act.busy || bad.includes(x)} onClick={() => act.run(async () => { const r = await send(x); if (!r.ok) setBad([...bad, x]); })}>“{x}”</button>)}</div>{bad.length > 0 && <p className="error" role="alert">{s.contact} looks away. That was not the phrase.</p>}</>;
}
/* The safe opens with RSA decryption: code = c^d mod n */
const power = (b, e, n) => { let r = 1n; b %= n; while (e) { if (e & 1n) r = (r * b) % n; b = (b * b) % n; e >>= 1n; } return r; };
function Lock({ s, send, act }) {
  const chips = useMemo(() => [['c', s.c], ['d', s.d], ['n', s.n]].sort((a, b) => a[1] - b[1]), [s.c]), [put, setPut] = useState([]), [bad, setBad] = useState(''), full = put.length === 3, code = full && power(BigInt(put[0][1]), BigInt(put[1][1]), BigInt(put[2][1])).toString().padStart(4, '0');
  return <><p>The lock shows the ciphertext <strong>{s.c}</strong> and the public number <strong>{s.n}</strong>. {s.contact} gave you the private key <strong>{s.d}</strong>. Put the numbers in the right places to decrypt the code.</p>
    <div className="formula" aria-label="code equals c to the power d, modulo n">code = {['c', 'd', 'n'].map((k, i) => <span key={k}>{i === 2 && <em>mod</em>}<button type="button" className={`slot5 ${i === 1 ? 'up' : ''}`} aria-label={`Place ${i + 1}, ${['ciphertext', 'private key', 'public number'][i]}`} onClick={() => { setPut(put.filter((_, j) => j !== i)); setBad(''); }}>{put[i]?.[1] ?? ['ciphertext', 'private key', 'public n'][i]}</button></span>)}</div>
    <div className="row">{chips.map(([k, v]) => <button type="button" key={k} disabled={full || put.some((x) => x[0] === k)} onClick={() => { tick(); setPut([...put, [k, v]]); }}>{v}</button>)}</div>
    <div className="keysafe"><strong>{full ? code : '••••'}</strong><button className="go" disabled={!full || act.busy} onClick={() => act.run(async () => { const r = await send(String(Number(code))); if (!r.ok) { setBad('The lock does not move. Were the numbers in the right places?'); setPut([]); } })}>Try this code</button></div>{bad && <p className="error" role="alert">{bad}</p>}<small>This is real RSA decryption with tiny numbers. ShadowNet does the same with 617 digits.</small></>;
}
function Report({ s, send, act }) {
  const [text, setText] = useState('');
  return <form className="form" onSubmit={(e) => { e.preventDefault(); act.run(() => send(text)); }}>{s.text && <p>Your orders were: {s.text}</p>}<Field label="Your report" hint="It is encrypted, signed with your key, and sent as a dispatch"><textarea id="ms-report" required minLength={5} maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Say what happened, in a few words." /></Field><div><button className="go big" disabled={act.busy}>{act.busy ? 'Encrypting…' : 'Send the report'}</button></div></form>;
}
function Debrief({ end: { finished: f, rank, points, next }, onDone }) {
  return <section className="debrief"><b className="ms-stamp">Mission complete</b><h2>{f.name}</h2><p>{f.city}. {f.slips ? `${f.slips} ${f.slips === 1 ? 'mistake' : 'mistakes'}, but nobody noticed.` : 'Not a single mistake.'}</p><strong className="plus">+{f.points}</strong><p>Your rank is {rank}, with {points.toLocaleString()} points.{next && ` ${(next.at - points).toLocaleString()} more to become ${next.name}.`}</p><button className="go big" autoFocus onClick={onDone}>See new offers</button></section>;
}
function Past({ done }) { return done.length ? <section className="section"><h2>Completed missions</h2><ul className="past5">{done.map((x) => <li key={x.id}><strong>{x.name}</strong><span>{x.city}</span><span>+{x.points}</span><small>{ago(x.at)}</small></li>)}</ul></section> : null; }
