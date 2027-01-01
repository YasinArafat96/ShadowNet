/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 6  ·  CREATE, VIEW AND EDIT POSTS                           ║
   ║  FEATURE 1  ·  burn after reading     FEATURE 3  ·  cover-text view      ║
   ║  EXTRA 11  ·  photos    EXTRA 12  ·  replies and read receipts           ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { isStill } from '../lib/motion.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SECTORS } from '../../../shared/sectors.js';
import { THEMES, canonical, fromCoverText, toCoverText } from '../../../shared/crypto/index.js';
import { api } from '../lib/api.js';
import { photoUrl, shrinkPhoto } from '../lib/photo.js';
import { Portrait } from '../lib/Scene.jsx';
import { Burning, Field, Hex, State, Tabs, ago, clock, useAction, useLoad, useNow } from '../lib/ui.jsx';

const TO = { network: 'Everyone in the network', handler: 'My handler', direct: 'One person', self: 'Only me' };
const FILTERS = [
  ['all', 'All', () => true], ['unread', 'Unread', (d) => d.unread || d.unreadReplies > 0], ['priority', 'Urgent and Flash', (d) => d.priority && d.priority !== 'routine'],
  ['essential', 'Essential', (d) => d.essential], ['burning', 'Burning', (d) => d.status === 'live' && (d.maxReads > 0 || d.expiresAt > 0)], ['mine', 'Sent by me', (d) => d.mine],
];

export default function Dispatches({ me, refreshOps, go, target }) {
  const feed = useLoad('/dispatches', 4000), [view, setView] = useState(target?.write ? { mode: 'write', preset: target.write } : { mode: 'none' }), [query, setQuery] = useState(''), [filter, setFilter] = useState('all'), act = useAction(), pane = useRef();
  const open = (d) => act.run(async () => { const full = await api.post(`/dispatches/${d.id}/open`); setView({ mode: 'read', d: full }); feed.reload(); refreshOps(); });
  const saved = async (id) => { await feed.reload(); refreshOps(); open({ id }); };
  useEffect(() => { if (target?.open) open({ id: target.open }); }, []);
  useEffect(() => { if (view.mode !== 'none' && innerWidth < 860) pane.current?.scrollIntoView({ behavior: 'smooth' }); }, [view.mode, view.d?.id]);

  const all = feed.data?.dispatches ?? [], test = FILTERS.find(([k]) => k === filter)[2], q = query.trim().toLowerCase();
  const shown = all.filter((d) => (filter === 'all' || test(d)) && (!q || [d.title, d.author?.codename, d.mission?.name, d.mission?.sector].some((t) => t?.toLowerCase().includes(q))));
  const live = all.find((d) => d.id === view.d?.id);
  return <div className="page">
    <header className="row between"><h1>Dispatches</h1><button className="go" onClick={() => setView({ mode: 'write' })}>Write a dispatch</button></header>
    <div className="finder"><input autoComplete="off" id="disp-search" type="search" aria-label="Search dispatches" placeholder="Search subject, sender or mission" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="row" role="group" aria-label="Filter">{FILTERS.map(([k, t, fn]) => { const n = k === 'all' ? 0 : all.filter(fn).length; return <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{t}{n ? ` ${n}` : ''}</button>; })}</div></div>
    {feed.data?.hidden > 0 && <p className="note">{feed.data.hidden} non-essential {feed.data.hidden === 1 ? 'dispatch is' : 'dispatches are'} hidden by a Crimson threat level.</p>}
    <div className="split">
      <State load={feed}>{() => shown.length ? <ul className="mails letters">{shown.map((d) => <li key={d.id} className={d.priority ?? ''}><Row d={d} current={view.d?.id === d.id} onOpen={() => (d.status === 'tampered' ? setView({ mode: 'tampered', d }) : d.voice ? go('voice', { open: d.id }) : open(d))} /></li>)}</ul> : <div className="blank"><p>{all.length ? 'Nothing matches.' : 'No dispatches yet. Write the first one.'}</p>{all.length > 0 && <button onClick={() => { setQuery(''); setFilter('all'); }}>Show all</button>}</div>}</State>
      <div ref={pane}>
        {act.message}
        {view.mode === 'none' && <div className="blank"><p>Choose a dispatch to decrypt it.</p></div>}
        {view.mode === 'write' && <Write key="new" me={me} preset={view.preset} onSaved={saved} onCancel={() => setView({ mode: 'none' })} />}
        {view.mode === 'edit' && <Write key={view.d.id} me={me} old={view.d} onSaved={saved} onCancel={() => setView({ mode: 'read', d: view.d })} />}
        {view.mode === 'read' && <Paper key={view.d.id + view.d.updatedAt + view.d.reads} d={view.d} pulse={live ? `${live.replies}/${live.seen}/${live.status}` : ''} me={me} go={go} onEdit={() => setView({ mode: 'edit', d: view.d })} onClose={() => { setView({ mode: 'none' }); feed.reload(); }} onBurned={feed.reload} />}
        {view.mode === 'tampered' && <div className="paper"><span className="stamp">Tampered</span><h2>This record is locked</h2><p>Its HMAC tag does not match its content, so someone changed the database directly. ShadowNet will not decrypt it, and the handlers have been alerted.</p><dl className="meta"><dt>Record</dt><dd>{view.d.id}</dd><dt>Stored tag</dt><dd><Hex v={view.d.tag} /></dd></dl></div>}
      </div>
    </div>
  </div>;
}

// The burning fuse: gets shorter until the dispatch destroys itself.
function Fuse({ d, now }) {
  if (d.expiresAt > 0) { const left = Math.max(0, Math.min(1, (d.expiresAt - now) / (d.expiresAt - d.createdAt))); return <span className="fuse" role="img" aria-label={`Burns in ${clock(d.expiresAt - now)}`}><i style={{ width: `${left * 100}%` }} /></span>; }
  if (d.maxReads > 0) return <span className="rounds" role="img" aria-label={`${d.maxReads - d.reads} of ${d.maxReads} reads left`}>{Array.from({ length: d.maxReads }, (_, i) => <i key={i} className={i < d.maxReads - d.reads ? 'full' : ''} />)}</span>;
  return null;
}

function Row({ d, current, onOpen }) {
  const now = useNow(1000);
  if (d.status === 'tampered') return <button className="hurt" onClick={onOpen}><strong>Tamper alert</strong><small>Record {d.id.slice(0, 8)} failed its integrity check</small></button>;
  const gone = d.status === 'burned', fresh = d.unread || d.unreadReplies > 0;
  const bits = [d.mine ? 'You' : d.author?.codename, ago(d.createdAt), d.audience === 'direct' && 'direct', d.audience === 'handler' && 'handler only', d.audience === 'self' && 'private', d.essential && 'essential', !gone && d.maxReads ? `${Math.max(0, d.maxReads - d.reads)} ${d.maxReads - d.reads === 1 ? 'read' : 'reads'} left` : null, !gone && d.expiresAt ? `burns in ${clock(d.expiresAt - now)}` : null].filter(Boolean);
  const extra = [d.replies > 0 && `${d.replies} ${d.replies === 1 ? 'reply' : 'replies'}${d.unreadReplies ? `, ${d.unreadReplies} new` : ''}`, d.voice && 'voice message', d.photo && 'photo', d.mission && d.mission.sector].filter(Boolean);
  return <button aria-current={current || undefined} onClick={onOpen}><Portrait name={d.author?.codename} size={48} /><span>
    {!gone && d.priority && d.priority !== 'routine' && <em className={`prio ${d.priority}`}>{d.priority === 'flash' ? 'Flash' : 'Urgent'}</em>}
    <strong className={gone ? 'gone' : fresh ? 'fresh' : ''}>{gone ? (d.voice ? 'Cracked' : 'Burned') : d.title ?? (d.maxReads ? 'Sealed. Opening it uses a read' : 'Self-destructed')}{fresh && !gone && <i className="dot" role="img" aria-label="Unread" />}</strong>
    <small>{bits.join(', ')}</small>{!gone && extra.length > 0 && <small className="extra">{extra.join(', ')}</small>}{!gone && <Fuse d={d} now={now} />}</span></button>;
}

// Scrambled letters settle into the real text, a few at a time.
function Unscramble({ text, className, ms = 1300 }) {
  const [out, set] = useState(null);
  useEffect(() => {
    if (isStill()) return;
    const chars = Array.from(text), when = chars.map((_, i) => (i / chars.length) * 0.62 + Math.random() * 0.36), pool = '0123456789ABCDEF#%&/=+<>', t0 = performance.now(); let raf, last = 0;
    const step = (t) => { const k = (t - t0) / ms; if (k >= 1) return set(null); if (t - last > 38) { last = t; set(chars.map((c, i) => (k > when[i] || /\s/.test(c) ? c : pool[Math.floor(Math.random() * pool.length)])).join('')); } raf = requestAnimationFrame(step); };
    set(chars.map((c) => (/\s/.test(c) ? c : pool[Math.floor(Math.random() * pool.length)])).join('')); raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text]);
  return <div className={`${className} ${out === null ? '' : 'coded'}`}>{out === null ? text : <><span className="real">{text}</span><span className="noise" aria-hidden="true">{out}</span></>}</div>;
}

function Paper({ d, pulse, me, go, onEdit, onClose, onBurned }) {
  const [tab, setTab] = useState('plain'), [burning, setBurning] = useState(null), [gone, setGone] = useState(null), [talk, setTalk] = useState(null), act = useAction(), now = useNow(), result = useRef(null);
  const load = useCallback(async () => { if (d.status === 'live' && !d.burning) setTalk(await api.post(`/dispatches/${d.id}/thread`).catch(() => null)); }, [d]);
  useEffect(() => { load(); }, [load, pulse]);
  useEffect(() => { if (d.status === 'live' && d.expiresAt && d.expiresAt <= now && !gone && !burning) setBurning('timer'); }, [now]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  if (d.status === 'burned' || gone) return <Receipt d={d} mineOnly={gone === 'mine'} receipt={gone?.receipt} onClose={onClose} />;
  // burning: 'all' = destroy for everyone, 'mine' = only my copy, 'page' and 'timer' = the server already erased it
  const destroy = async () => { result.current = burning; if (burning === 'all') result.current = await api.del(`/dispatches/${d.id}`); if (burning === 'mine') await api.post(`/dispatches/${d.id}/burn-mine`); };
  return <><article className="paper">
    {!d.burning && <Fuse d={d} now={now} />}
    <div className="clip"><Portrait name={d.author.codename} size={78} /></div>
    <div className="row between"><small>{d.mine ? 'You' : d.author.codename}, {d.author.sector}. {new Date(d.createdAt).toLocaleString()}{d.edits ? `, edited ${d.edits} ${d.edits === 1 ? 'time' : 'times'}` : ''}</small>{d.expiresAt > 0 && <strong>Burns in {clock(d.expiresAt - now)}</strong>}</div>
    <div className="row">{d.priority !== 'routine' && <span className="stamp">{d.priority === 'flash' ? 'Flash' : 'Urgent'}</span>}{d.essential && <span className="eyes">Eyes only</span>}</div>
    <h2>{d.title}</h2>
    <Tabs label="View" value={tab} onChange={setTab} items={[['plain', 'Message'], ['cover', 'Cover text'], ['raw', 'Raw ciphertext']]} />
    {tab === 'plain' && <><Unscramble className="body" text={d.body} />
      {d.photo?.data && <figure className="print"><img src={photoUrl(d.photo.data)} alt="Attached to this dispatch" /><figcaption>Decrypted from {d.photo.data.length > 0 ? Math.ceil((d.photo.data.length * 0.75) / 240) : 0} ElGamal blocks</figcaption></figure>}
      {d.photo?.locked && <p><strong>The photo is locked.</strong> It failed its integrity check, so it was changed outside ShadowNet.</p>}
      {d.mission && <div><button onClick={() => go('situation', { city: d.mission.sector, mission: d.mission.id })}>Mission {d.mission.name}: open the map of {d.mission.sector}</button></div>}</>}
    {tab === 'cover' && <Cover d={d} />}
    {tab === 'raw' && <Raw d={d} />}
    <dl className="meta"><dt>Author seal</dt><dd>{d.seal.ok ? 'Valid ECDSA signature' : 'Not valid'}</dd><dt>HMAC tag</dt><dd><Hex v={d.tag} max={32} /></dd><dt>Sent to</dt><dd>{TO[d.audience]}</dd>
      {d.mine && d.audience !== 'self' && <><dt>Opened by</dt><dd>{talk?.receipts?.length ? talk.receipts.map((r) => `${r.codename} (${ago(r.at)})`).join(', ') : 'Nobody yet'}</dd></>}</dl>
    {d.burning && <p><strong>This was the last read.</strong> The ciphertext is already erased from the database. This copy is only on your screen.</p>}
    {act.message}
    {burning
      ? <div className="row overfire">{burning !== 'timer' && <button className="stop" onClick={() => setBurning(null)}>Stop</button>}</div>
      : <div className="row">{d.mine && <button onClick={onEdit}>Edit</button>}{!d.burning && <button onClick={onClose}>Close</button>}
        {d.burning ? <button className="burnit" onClick={() => setBurning('page')}>Burn this page</button> : <>
          {!d.mine && <button className="burnit" title="Removes it from your side only" onClick={() => setBurning('mine')}>Burn my copy</button>}
          {(d.mine || me.role === 'handler') && <button className="burnit" title="Destroys it in the database" onClick={() => setBurning('all')}>{d.audience === 'self' ? 'Burn' : 'Burn for everyone'}</button>}</>}</div>}
    {burning && <Burning onFull={destroy} onFail={(m) => { setBurning(null); act.setError(m); }} onDone={() => { setGone(result.current ?? 'timer'); onBurned(); }} />}
  </article>
  {!d.burning && !burning && d.audience !== 'self' && <Talk d={d} talk={talk} reload={async () => { await load(); onBurned(); }} />}</>;
}

/* EXTRA 12: the conversation under a dispatch */
function Talk({ d, talk, reload }) {
  const [body, setBody] = useState(''), [fire, setFire] = useState(null), act = useAction();
  const send = (e) => { e.preventDefault(); act.run(async () => { await api.post('/dispatches', { replyTo: d.id, body }); setBody(''); await reload(); }); };
  return <section className="talk"><h3>{talk?.replies.length ? 'Conversation' : 'No replies yet'}</h3>
    {talk?.replies.map((r) => <article key={r.id} className={`slip ${r.mine ? 'mine' : ''}`}>
      {fire === r.id && <Burning ms={1300} onFull={() => api.del(`/dispatches/${r.id}`)} onFail={(m) => { setFire(null); act.setError(m); }} onDone={async () => { await reload(); setFire(null); }} />}
      {r.tampered ? <p><strong>Tamper alert.</strong> This reply failed its integrity check and is locked.</p> : r.locked ? <p>The keys of {r.author} are suspended.</p> : <><Portrait name={r.author} size={42} /><div><small><b>{r.mine ? 'You' : r.author}</b>, {ago(r.createdAt)}{r.seal ? '' : ', seal not valid'}{r.mine ? `, ${r.seen ? `opened by ${r.seen}` : 'not opened yet'}` : ''}</small><Unscramble className="body" text={r.body} ms={700} />{r.mine && (fire === r.id ? <button className="stop overfire" onClick={() => setFire(null)}>Stop</button> : <button className="burnit" onClick={() => setFire(r.id)}>Burn</button>)}</div></>}
    </article>)}
    <form className="answer" onSubmit={send}><Field label="Reply" hint={`Only the people who can read this dispatch will see it.${d.expiresAt ? ' It burns at the same moment.' : ''}`}><textarea id="disp-reply" required maxLength={2000} rows={3} value={body} onChange={(e) => setBody(e.target.value)} /></Field>{act.message}<div><button className="go" disabled={act.busy || !body.trim()}>{act.busy ? 'Encrypting…' : 'Encrypt and reply'}</button></div></form>
  </section>;
}

function Receipt({ d, receipt, mineOnly, onClose }) {
  const r = receipt ?? d.receipt;
  if (mineOnly) return <article className="paper"><span className="stamp">Burned</span><h2>Your copy is gone</h2><p>The server will never show you this dispatch again. The author and the other readers still have it.</p><div><button onClick={onClose}>Close</button></div></article>;
  return <article className="paper"><span className="stamp">Burned</span><h2>Burn receipt</h2><p>The message no longer exists. This receipt proves what was destroyed without showing it.</p>
    {r ? <dl className="meta"><dt>Destroyed</dt><dd>{new Date(r.burnedAt).toLocaleString()}</dd><dt>Reason</dt><dd>{r.reason}</dd><dt>SHA-256 of ciphertext</dt><dd><Hex v={r.cipherHash} /></dd><dt>Receipt signature r</dt><dd><Hex v={r.proof.r} /></dd></dl> : <p className="muted">Close this page and open the entry again to see the full receipt.</p>}
    <div><button onClick={onClose}>Close</button></div></article>;
}

/* FEATURE 3: the same ciphertext, written as harmless sentences */
function Cover({ d }) {
  const [theme, setTheme] = useState(d.theme);
  const text = useMemo(() => toCoverText(d.cipher, theme), [d, theme]);
  const same = useMemo(() => canonical(fromCoverText(text, theme)) === canonical(d.cipher), [text]);
  return <><div className="row">{Object.entries(THEMES).map(([k, t]) => <label key={k} className="check"><input type="radio" name="theme" checked={theme === k} onChange={() => setTheme(k)} />{t.label}</label>)}</div>
    <div className="chatter" tabIndex={0}>{text.join(' ')}</div>
    <small>{text.length} sentences. {same ? 'Decoded again just now: identical to the ciphertext.' : 'Decoding failed.'}</small></>;
}

/* EXTRA 4: NUMBERS STATION. Reads the ciphertext aloud like the shortwave
   radio stations that sent orders to real spies. */
function Raw({ d }) {
  const [on, setOn] = useState(false), ctx = useRef();
  const stop = () => { if (!ctx.current) return; const a = ctx.current; ctx.current = null; window.speechSynthesis?.cancel(); a.close(); setOn(false); };
  useEffect(() => () => { const a = ctx.current; ctx.current = null; a?.close(); }, []);
  const play = () => {
    if (on) return stop();
    setOn(true);
    const digits = String(BigInt('0x' + d.cipher[0].a.slice(0, 26))).slice(0, 30), a = (ctx.current = new AudioContext()), t = a.currentTime;
    [523, 659, 784, 659, 523, 392].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + i * 0.34); g.gain.exponentialRampToValueAtTime(0.16, t + i * 0.34 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.34 + 0.33); o.connect(g).connect(a.destination); o.start(t + i * 0.34); o.stop(t + i * 0.34 + 0.34); });
    const noise = a.createBufferSource(), buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() - 0.5) * 0.035; noise.buffer = buf; noise.loop = true; noise.connect(a.destination); noise.start();
    if (!window.speechSynthesis) { setTimeout(stop, 4000); return; }
    const say = new SpeechSynthesisUtterance('Attention. ' + digits.match(/.{1,5}/g).map((g) => g.split('').join(' ')).join('. ') + '. End.'); say.rate = 0.75; say.pitch = 0.7; say.lang = 'en-GB'; say.onend = stop; say.onerror = stop;
    setTimeout(() => ctx.current && speechSynthesis.speak(say), 2300);
  };
  return <><div className="hex" tabIndex={0}>{d.cipher.map((b, i) => <p key={i}>a = {b.a}<br /><br />b = {b.b}</p>)}</div><div className="row"><button onClick={play}>{on ? 'Stop the broadcast' : 'Broadcast as a numbers station'}</button><small>{d.cipher.length} ElGamal {d.cipher.length === 1 ? 'block' : 'blocks'}, 2048 bits each</small></div></>;
}

function Write({ me, old, preset, onSaved, onCancel }) {
  const start = old ? { title: old.title, body: old.body, essential: old.essential, theme: old.theme, priority: old.priority } : { title: '', body: '', audience: 'network', recipientId: '', maxReads: 0, timer: 0, essential: false, theme: 'cargo', priority: 'routine' };
  const link = old?.mission ?? preset?.mission ?? null;
  const [f, setF] = useState(start), [city, setCity] = useState(link?.sector ?? ''), [mission, setMission] = useState(link?.id ?? ''), [list, setList] = useState(link ? [link] : []), [photo, setPhoto] = useState(undefined);
  const people = useLoad('/contacts'), { busy, run, message } = useAction(), pic = useAction();
  useEffect(() => { if (!city) { setList([]); return; } let on = true; api.get(`/missions/${city}`).then((m) => on && setList(m.filter((x) => x.name))).catch(() => {}); return () => { on = false; }; }, [city]);
  const bind = (k) => ({ id: `disp-${k}`, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const attach = (e) => { const file = e.target.files[0]; e.target.value = ''; if (file) pic.run(async () => { setPhoto(await shrinkPhoto(file)); }); };
  const preview = photo === undefined ? old?.photo?.data : photo;
  const submit = (e) => { e.preventDefault(); run(async () => { const data = { ...f, missionId: mission || null, ...(photo !== undefined && { photo }) }, r = old ? await api.put(`/dispatches/${old.id}`, data) : await api.post('/dispatches', data); onSaved(old?.id ?? r.id); }); };
  return <form className="form" onSubmit={submit}>
    <h2>{old ? 'Edit dispatch' : 'New dispatch'}</h2>
    <fieldset className="choice"><legend>Priority</legend><div className="levels">{[['routine', 'Routine', '#7fd6b4'], ['urgent', 'Urgent', '#f4b63f'], ['flash', 'Flash', '#ff6a5e']].map(([k, t, c]) => <label key={k} style={{ '--c': c }}><input id={`disp-prio-${k}`} type="radio" name="prio" checked={f.priority === k} onChange={() => setF({ ...f, priority: k })} />{t}</label>)}</div>{f.priority === 'flash' && <small>Flash takes over the screen of everyone who receives it. Use it only for emergencies.</small>}</fieldset>
    <Field label="Subject"><input autoComplete="off" required maxLength={120} {...bind('title')} /></Field>
    <Field label="Message"><textarea required maxLength={4000} rows={7} {...bind('body')} /></Field>
    {!old && <><div className="pair">
      <Field label="Send to"><select {...bind('audience')}>{Object.entries(TO).filter(([k]) => k !== 'handler' || me.hasHandler).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
      {f.audience === 'direct' && <Field label="Recipient"><select required {...bind('recipientId')}><option value="">Choose a person</option>{people.data?.map((p) => <option key={p.id} value={p.id}>{p.codename}, {p.sector}</option>)}</select></Field>}
    </div><div className="pair">
      <Field label="Burn after"><select {...bind('maxReads')}><option value={0}>No read limit</option>{[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'read' : 'reads'}</option>)}</select></Field>
      <Field label="Self-destruct timer"><select {...bind('timer')}><option value={0}>No timer</option><option value={60}>1 minute</option><option value={300}>5 minutes</option><option value={3600}>1 hour</option><option value={86400}>24 hours</option></select></Field>
    </div></>}
    <div className="pair"><Field label="Link to a mission"><select id="disp-city" value={city} onChange={(e) => { setCity(e.target.value); setMission(''); }}><option value="">No mission</option>{Object.keys(SECTORS).map((c) => <option key={c}>{c}</option>)}</select></Field>
      {city && <Field label={`Mission in ${city}`}><select id="disp-mission" required value={mission} onChange={(e) => setMission(e.target.value)}><option value="">Choose a mission</option>{list.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}</div>
    <div className="attach">{preview && <img src={photoUrl(preview)} alt="Photo to attach" />}<div className="form"><Field label="Photo" hint="Shrunk in your browser, and hidden location data is removed"><input id="disp-photo" type="file" accept="image/*" onChange={attach} /></Field>{preview && <div><button type="button" onClick={() => setPhoto(null)}>Remove photo</button></div>}{pic.message}</div></div>
    <Field label="Cover text style"><select {...bind('theme')}>{Object.entries(THEMES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select></Field>
    <label className="check"><input id="disp-essential" type="checkbox" disabled={f.priority === 'flash'} checked={f.essential || f.priority === 'flash'} onChange={(e) => setF({ ...f, essential: e.target.checked })} /><span>Essential. Stays visible at Crimson</span></label>
    {message}
    <div className="row"><button className="go" disabled={busy || pic.busy}>{busy ? 'Encrypting…' : old ? 'Save changes' : 'Encrypt and send'}</button><button type="button" onClick={onCancel}>Cancel</button></div>
  </form>;
}
