/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 1  ·  SPLIT-KEY DIRECTIVES (the "two-man rule")  ·  screen        ║
   ║    standard = turn your key any time before the deadline                 ║
   ║    urgent   = all keys within seconds, or every key springs back         ║
   ║  EXTRA 16  ·  operatives ask chosen agents for a decision                ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, call } from '../lib/api.js';
import LaunchConsole, { CurvePicture, KeySplit } from '../lib/Console.jsx';
import KeyTurn from '../lib/KeyTurn.jsx';
import { Portrait } from '../lib/Scene.jsx';
import { alarm, thud, tick } from '../lib/sound.js';
import { Burning, Field, Hex, State, ago, clock, useAction, useLoad, useNow } from '../lib/ui.jsx';

const DAY = 86400e3, opened = new Set();
const needsMe = (d) => { const h = d.holders?.find((x) => x.id === d.me); return d.status === 'sealed' && h && !h.turned && !h.refused; };
const STATE = { sealed: 'Sealed', open: 'Open', refused: 'Refused', expired: 'Expired', cancelled: 'Cancelled' };
const long = (ms) => (ms > DAY ? `${Math.floor(ms / DAY)} d ${Math.floor((ms % DAY) / 3600e3)} h` : clock(ms));

export default function Directives({ me, demo, target, refreshOps }) {
  const load = useLoad('/directives', 6000), [pick, setPick] = useState(target?.open ?? null), [making, setMaking] = useState(false), [live, setLive] = useState({}), [split, setSplit] = useState(null), hold = useRef(null), revs = useRef('');
  // Live roll call: tell the server that I am here, and learn who else is.
  const beat = useCallback(async () => { try { const l = await call('POST', '/directives/live', { holding: hold.current }, { poll: true }); setLive(l); const r = Object.values(l).map((x) => x.rev).join(); if (revs.current && r !== revs.current) load.reload(); revs.current = r; } catch { /* next time */ } }, [load.reload]);
  useEffect(() => { beat(); const t = setInterval(beat, 1500); return () => clearInterval(t); }, []);
  const list = (load.data ?? []).filter((d) => !d.tampered), rank = (d) => (needsMe(d) ? (d.type === 'urgent' ? 0 : 1) : d.status === 'sealed' ? 2 : 3), sorted = [...list].sort((a, b) => rank(a) - rank(b) || b.createdAt - a.createdAt), cur = list.find((d) => d.id === pick) ?? sorted[0];
  const refresh = async () => { await load.reload(); refreshOps(); };
  return <div className="page">
    <header className="row between"><h1>Directives</h1>{!making && <button className="go" onClick={() => setMaking(true)}>{me.role === 'handler' ? 'Seal a new order' : 'Ask for a decision'}</button>}</header>
    {demo && <p className="note">In this showcase the computer plays the other agents. After you turn your key, they answer within seconds.</p>}
    {split && <KeySplit holders={split} onDone={() => setSplit(null)} />}
    {making ? <Make me={me} onCancel={() => setMaking(false)} onDone={async (id, holders) => { setMaking(false); setSplit(holders); setPick(id); await refresh(); }} />
      : <State load={load}>{() => <>{load.data.some((d) => d.tampered) && <p className="error">A directive failed its integrity check and is locked.</p>}
        {!list.length ? <div className="blank"><p>You hold no keys right now.</p></div> : <div className="split">
          <ul className="mails dirs">{sorted.map((d) => <li key={d.id} className={d.type}><button aria-current={cur.id === d.id || undefined} onClick={() => setPick(d.id)}><span><em className={`prio ${d.type === 'urgent' ? 'flash' : 'calm'}`}>{d.type === 'urgent' ? 'Urgent' : 'Standard'}</em><strong className={d.status === 'sealed' || d.status === 'open' ? '' : 'gone'}>{d.title}{needsMe(d) && <i className="dot" role="img" aria-label="Needs your key" />}</strong><small>{d.request ? `${d.by} asks for a decision` : `Order from ${d.by}`}</small><small className="extra">{d.status === 'sealed' ? `${d.holders.filter((h) => h.turned).length} of ${d.k} keys turned` : STATE[d.status]}</small></span></button></li>)}</ul>
          <Room key={cur.id} d={cur} live={live[cur.id]} setHold={(on) => { hold.current = on ? cur.id : null; beat(); }} refresh={refresh} />
        </div>}</>}</State>}
  </div>;
}

function Room({ d, live, setHold, refresh }) {
  const now = useNow(250), act = useAction(), [saying, setSaying] = useState(false), [why, setWhy] = useState(''), [fire, setFire] = useState(false), was = useRef(d.status), slips = useRef(d.slips), [slip, setSlip] = useState(false), [show, setShow] = useState(false), last = useRef(), top = useRef();
  const own = d.holders.find((h) => h.id === d.me), turned = d.holders.filter((h) => h.turned).length, left = d.windowEnds ? d.windowEnds - now : null, sec = left !== null ? Math.ceil(left / 1000) : null;
  useEffect(() => { // play each ending once
    if (d.status === 'open' && !opened.has(d.id)) { opened.add(d.id); if (was.current === 'sealed') { setShow(true); top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); alarm(4); setTimeout(thud, 1300); setTimeout(() => setShow(false), 5200); } }
    if (was.current === 'sealed' && ['refused', 'expired', 'cancelled'].includes(d.status)) setFire(true);
    was.current = d.status;
    if (d.slips > slips.current) { setSlip(true); thud(); setTimeout(() => setSlip(false), 3500); } slips.current = d.slips;
  }, [d.status, d.slips]);
  useEffect(() => { if (d.status === 'sealed' && sec !== null && sec > 0 && last.current !== sec) { last.current = sec; tick(sec <= 10); } }, [sec]);
  const post = (what, body) => act.run(async () => { await api.post(`/directives/${d.id}/${what}`, body); await refresh(); });
  return <div className="room">
    <section ref={top} className={`chamber ${d.type} ${d.status} ${slip ? 'slip-back' : ''}`}>
      <header><div><h2>{d.title}</h2><p>{d.request ? `${d.by} asks for this decision` : `Order from ${d.by}`}. {d.k} of {d.n} keys are needed.</p></div>
        {d.status === 'sealed' && (d.windowEnds && left > 0 ? <div className="count crit" role="timer">{clock(left + 999)}</div> : <div className="until"><b>{d.type === 'urgent' ? `${d.windowMs / 1000} s` : long(d.deadline - now)}</b><small>{d.type === 'urgent' ? 'for all keys, after the first' : 'until it expires'}</small></div>)}</header>
      <LaunchConsole d={d} live={live} show={show} />
      {slip && <p className="slipnote" role="alert">Too late. Every key sprang back.</p>}
      {fire && <Burning ms={1600} onDone={() => setFire(false)} onFail={() => setFire(false)} />}
    </section>
    {d.reason && <blockquote className="why"><small>{d.request ? 'Why' : 'Background'}</small><p>{d.reason}</p></blockquote>}
    {act.message}
    {d.status === 'sealed' && own && !own.refused && <section className="mykey"><KeyTurn turned={own.turned} urgent={d.type === 'urgent'} busy={act.busy} disabled={own.turned} onHold={setHold} onTurn={async () => { const ok = await post('turn'); if (ok) setTimeout(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 650); return ok; }} />
      <div><h3>{own.turned ? 'Your key is turned' : 'Drag your key to the right'}</h3><p>{own.turned ? (d.type === 'urgent' ? 'The others must follow before the clock reaches zero.' : 'You can leave this page. The order opens when enough keys are turned.') : d.type === 'urgent' ? `Your key ${turned ? 'joins' : 'starts'} the countdown. If the others are too slow, all keys spring back.` : 'You can take your time and decide before the deadline.'}</p>
        {!own.turned && !saying && <button onClick={() => setSaying(true)}>Refuse</button>}
        {saying && !own.turned && <form className="form plain" onSubmit={(e) => { e.preventDefault(); post('refuse', { reason: why }); }}><Field label="Why do you refuse?" hint="The other holders will see this"><input autoComplete="off" id="dir-why" required maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} /></Field><div className="row"><button disabled={act.busy}>Refuse this directive</button><button type="button" className="link" onClick={() => setSaying(false)}>Go back</button></div></form>}</div></section>}
    {d.order && <article className={`paper file ${show ? 'arrive' : ''}`}><span className="stamp">Declassified</span><h2>{d.title}</h2><p className="body">{d.order}</p><p>{d.holders.filter((h) => h.confirmed?.ok).length} of {d.n} holders signed that they read it.</p>{own && !own.confirmed && <div><button className="burnit" disabled={act.busy} onClick={() => post('confirm')}>{act.busy ? 'Signing…' : 'Sign and confirm'}</button></div>}</article>}
    {d.status === 'open' && !d.order && <p>The order is open. Only its key holders can read it.</p>}
    {['refused', 'expired', 'cancelled'].includes(d.status) && <article className="paper file"><span className="stamp">{STATE[d.status]}</span><h2>{d.title}</h2><p>{{ refused: 'Too many holders refused, so it can never be opened.', expired: 'Nobody opened it in time.', cancelled: 'It was withdrawn.' }[d.status]} The sealed text and every key share were destroyed {ago(d.closedAt)}.</p></article>}
    {d.holders.some((h) => h.reason) && <section className="section"><h3>Refusals</h3>{d.holders.filter((h) => h.reason).map((h) => <div className="row" key={h.id}><Portrait name={h.codename} size={40} /><p><strong>{h.codename}:</strong> {h.reason}</p></div>)}</section>}
    {d.status !== 'refused' && d.status !== 'expired' && d.status !== 'cancelled' && <CurvePicture d={d} />}
    {d.status === 'sealed' && <div className="row between"><div><small>Sealed text in the database</small><br /><Hex v={d.cipher} max={64} /></div>{d.canCancel && <button disabled={act.busy} onClick={() => post('cancel')}>Withdraw and destroy</button>}</div>}
  </div>;
}

function Make({ me, onDone, onCancel }) {
  const boss = me.role === 'handler', people = useLoad('/contacts'), [f, setF] = useState({ type: 'standard', title: '', reason: '', order: '', holders: boss ? [me.id] : [], k: boss ? 2 : 4, limitMs: 3 * DAY, windowMs: 60e3 }), { busy, run, message } = useAction();
  const everyone = [...(boss ? [{ id: me.id, codename: me.codename, sector: me.sector }] : []), ...(people.data ?? [])], total = f.holders.length + (boss ? 0 : 1), k = Math.max(2, Math.min(f.k, Math.max(2, total)));
  const bind = (key, num) => ({ id: `dir-${key}`, value: f[key], onChange: (e) => setF({ ...f, [key]: num ? +e.target.value : e.target.value }) });
  const flip = (id) => { const holders = f.holders.includes(id) ? f.holders.filter((x) => x !== id) : [...f.holders, id]; setF({ ...f, holders, k: boss ? Math.min(f.k, Math.max(2, holders.length)) : holders.length + 1 }); };
  const submit = (e) => { e.preventDefault(); run(async () => { const r = await api.post('/directives', { ...f, k }); onDone(r.id, [...(boss ? [] : [{ id: me.id, codename: me.codename }]), ...everyone.filter((p) => f.holders.includes(p.id))]); }); };
  return <form className="form" onSubmit={submit}>
    <h2>{boss ? 'Seal a new order' : 'Ask for a decision'}</h2>
    <fieldset className="choice"><legend>Type</legend><div className="types">{[['standard', 'Standard', 'Hours or days. Everyone turns their key when they are ready.'], ['urgent', 'Urgent', 'All keys within seconds of each other, or they spring back.']].map(([key, t, text]) => <label key={key} className={key}><input id={`dir-type-${key}`} type="radio" name="dtype" checked={f.type === key} onChange={() => setF({ ...f, type: key })} /><strong>{t}</strong><span>{text}</span></label>)}</div></fieldset>
    <Field label={boss ? 'Name' : 'The decision you want'}><input autoComplete="off" required maxLength={80} {...bind('title')} /></Field>
    <Field label={boss ? 'Background' : 'Why'} hint="The key holders read this before they decide"><textarea required={!boss} rows={3} maxLength={600} {...bind('reason')} /></Field>
    <Field label={boss ? 'Order' : 'Sealed details'} hint={boss ? 'Nobody can read this until enough keys are turned' : 'Optional. Opens only if the decision is approved'}><textarea required={boss} rows={4} maxLength={2000} {...bind('order')} /></Field>
    <fieldset className="choice"><legend>{boss ? 'Key holders' : `Agents who turn their keys with you (${f.holders.length} chosen, 3 is usual)`}</legend><div className="crew">{everyone.map((p) => <label key={p.id}><input id={`dir-p-${p.id}`} type="checkbox" disabled={!f.holders.includes(p.id) && total >= 8} checked={f.holders.includes(p.id)} onChange={() => flip(p.id)} /><Portrait name={p.codename} size={54} /><span><b>{p.id === me.id ? 'You' : p.codename}</b><small>{p.sector}</small></span></label>)}</div></fieldset>
    <div className="pair"><Field label="Keys needed"><select {...bind('k', true)} value={k}>{Array.from({ length: Math.max(1, total - 1) }, (_, i) => <option key={i} value={i + 2}>{i + 2 === total ? `All ${total}` : `${i + 2} of ${Math.max(2, total)}`}</option>)}</select></Field>
      {f.type === 'urgent' && <Field label="All keys within"><select {...bind('windowMs', true)}><option value={30e3}>30 seconds</option><option value={60e3}>1 minute</option><option value={180e3}>3 minutes</option></select></Field>}
      <Field label="Expires after"><select {...bind('limitMs', true)}><option value={3600e3}>1 hour</option><option value={DAY}>24 hours</option><option value={3 * DAY}>3 days</option><option value={7 * DAY}>7 days</option></select></Field></div>
    {message}<div className="row"><button className="go" disabled={busy || total < 2}>{busy ? 'Splitting the key…' : boss ? 'Split the key and seal' : 'Split the key and ask'}</button><button type="button" onClick={onCancel}>Cancel</button></div>
  </form>;
}
