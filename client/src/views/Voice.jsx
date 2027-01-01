/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 22  ·  MASKED VOICE MESSAGES                                      ║
   ║  The sender writes. The receiver hears a false voice. Only the text and  ║
   ║  the recipe of the mask are sent, encrypted with ElGamal and signed with ║
   ║  ECDSA, exactly like a dispatch. No audio of a person exists anywhere.   ║
   ║  FEATURE 1: a voice message does not burn. The player CRACKS.            ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useMemo, useRef, useState } from 'react';
import { sha256Hex } from '../../../shared/crypto/index.js';
import { MASKS, MAX_VOICE, PLACES } from '../../../shared/voices.js';
import { api } from '../lib/api.js';
import { Portrait } from '../lib/Scene.jsx';
import Shatter from '../lib/Shatter.jsx';
import { latch, tick } from '../lib/sound.js';
import { Field, Hex, State, ago, clock, useAction, useLoad, useNow } from '../lib/ui.jsx';
import { disguise, hush, play } from '../lib/voice.js';

const TO = { network: 'Everyone in the network', handler: 'My handler', direct: 'One person', self: 'Only me' };
const length = (text, rate) => Math.max(1, Math.round(text.length / (14 * rate))) * 1000;

export default function Voice({ me, target, refreshOps }) {
  const feed = useLoad('/dispatches', 4000), [view, setView] = useState({ mode: 'none' }), act = useAction(), pane = useRef(), list = (feed.data?.dispatches ?? []).filter((d) => d.voice);
  const open = (d) => act.run(async () => { hush(); const full = await api.post(`/dispatches/${d.id}/open`); setView({ mode: 'hear', d: full }); feed.reload(); refreshOps(); });
  useEffect(() => { if (target?.open) open({ id: target.open }); return hush; }, []);
  useEffect(() => { if (view.mode !== 'none' && innerWidth < 860) pane.current?.scrollIntoView({ behavior: 'smooth' }); }, [view.mode, view.d?.id]);
  return <div className="page voices"><header className="row between"><div><h1>Voice messages</h1><p className="muted">You write it. They hear a stranger. Your real voice is never recorded.</p></div><button className="go big" onClick={() => { hush(); setView({ mode: 'make' }); }}>Make a voice message</button></header>
    <div className="split"><State load={feed}>{() => list.length ? <ul className="mails">{list.map((d) => <li key={d.id} className={d.priority ?? ''}><Row d={d} current={view.d?.id === d.id} onOpen={() => open(d)} /></li>)}</ul> : <div className="blank"><p>No voice messages yet. Make the first one.</p></div>}</State>
      <div ref={pane}>{act.message}
        {view.mode === 'none' && <div className="blank"><p>Choose a message to put it in the player.</p></div>}
        {view.mode === 'make' && <Studio me={me} onSent={async (id) => { await feed.reload(); refreshOps(); open({ id }); }} onCancel={() => setView({ mode: 'none' })} />}
        {view.mode === 'hear' && <Player key={view.d.id + view.d.reads} d={view.d} me={me} onClose={() => { hush(); setView({ mode: 'none' }); feed.reload(); }} onGone={feed.reload} />}</div></div></div>;
}
function Row({ d, current, onOpen }) {
  const now = useNow(1000), gone = d.status === 'burned', left = d.maxReads - d.reads;
  return <button aria-current={current || undefined} onClick={onOpen}><svg className={`mini ${gone ? 'broken6' : ''}`} viewBox="0 0 60 46" aria-hidden="true"><rect x="2" y="2" width="56" height="42" rx="6" /><circle cx="20" cy="21" r="8" /><circle cx="40" cy="21" r="8" />{gone ? <path d="M30 2L26 16L36 22L24 32L30 44" /> : <path d="M14 38h32" />}</svg><span>{!gone && d.priority && d.priority !== 'routine' && <em className={`prio ${d.priority}`}>{d.priority === 'flash' ? 'Flash' : 'Urgent'}</em>}<strong className={gone ? 'gone' : d.unread ? 'fresh' : ''}>{gone ? 'Cracked' : d.title ?? 'Sealed. Opening it uses a play'}{d.unread && !gone && <i className="dot" role="img" aria-label="Not heard yet" />}</strong><small>{[d.mine ? 'You' : d.author?.codename, ago(d.createdAt), !gone && d.maxReads ? `${Math.max(0, left)} ${left === 1 ? 'play' : 'plays'} left` : null, !gone && d.expiresAt ? `cracks in ${clock(d.expiresAt - now)}` : null].filter(Boolean).join(', ')}</small></span></button>;
}

/* The music player. Its bars come from the hash of the message. */
function Device({ box, title, from, text, voice, at, on, onPlay, disabled }) {
  const bars = useMemo(() => Array.from(sha256Hex(text + voice.mask), (c, i) => 0.16 + 0.84 * (parseInt(c, 16) / 15) * (0.45 + 0.55 * Math.abs(Math.sin(i * 0.41)))), [text, voice.mask]), all = length(text, voice.rate);
  return <div className={`device ${on ? 'on' : ''}`} ref={box}><i className="screw a" /><i className="screw b" /><i className="screw c" /><i className="screw d" />
    <div className="glass6"><div className="info6"><strong>{title}</strong><span>{from}</span></div><div className="deck6">{[0, 1].map((k) => <svg key={k} viewBox="0 0 80 80" className="reel6" aria-hidden="true"><circle cx="40" cy="40" r="37" style={{ strokeWidth: 0 }} /><circle cx="40" cy="40" r={k ? 14 + at * 18 : 32 - at * 18} className="wound6" />{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M40 29v7" transform={`rotate(${a} 40 40)`} />)}<circle cx="40" cy="40" r="11" className="hole6" /></svg>)}</div>
      <svg className="wave6" viewBox="0 0 640 90" preserveAspectRatio="none" aria-hidden="true">{bars.map((h, i) => <rect key={i} x={i * 10 + 2} width="6" y={45 - h * 42} height={h * 84} className={i / 64 < at ? 'lit' : ''} style={{ '--k': `${-((i * 37) % 9) / 10}s` }} />)}</svg><div className="time6"><span>{clock(all * at)}</span><span>{MASKS[voice.mask].name}</span><span>{clock(all)}</span></div></div>
    <div className="keys6"><button type="button" className="play6" disabled={disabled} onClick={onPlay} aria-label={on ? 'Stop' : 'Play'}><svg viewBox="0 0 40 40" aria-hidden="true">{on ? <path d="M11 10h18v20H11z" /> : <path d="M12 8l20 12-20 12z" />}</svg></button><span>SN-22</span></div></div>;
}
function useTape(text, voice, onEnd) {
  const [at, setAt] = useState(0), [on, setOn] = useState(false), [error, setError] = useState(''), end = useRef(onEnd); end.current = onEnd;
  const toggle = async () => { if (on) return hush(); setError(''); setAt(0); latch(); setOn(true); try { await play({ text, ...voice }, { onAt: setAt, onEnd: (how) => { setOn(false); if (how !== 'done') setAt(0); if (how === 'error') setError('The voice of this computer stopped. Press “Show the words” to read it.'); end.current?.(how); } }); } catch (e) { setOn(false); setError(e.message); } };
  return { at, on, error, toggle };
}

function Player({ d, me, onClose, onGone }) {
  const box = useRef(), [breaking, setBreaking] = useState(null), [gone, setGone] = useState(null), [words, setWords] = useState(false), [final, setFinal] = useState(false), [used, setUsed] = useState(false), limited = d.maxReads > 0 && !d.mine, act = useAction(), now = useNow(), result = useRef(null), alive = d.status === 'live', voice = d.voice, tape = useTape(d.body ?? '', voice?.mask ? voice : { mask: 'courier', pitch: 1, rate: 1 }, (how) => { if (how === 'error' || !limited) return; setUsed(true); if (d.burning) setTimeout(() => setBreaking((b) => b ?? 'page'), 900); });
  const crack = (how) => { hush(); setBreaking(how); };
  useEffect(() => { if (alive && d.expiresAt && d.expiresAt <= now && !gone && !breaking) crack('timer'); }, [now]);
  if (!alive || gone) { const r = gone?.receipt ?? d.receipt; return <article className="paper"><span className="stamp">Cracked</span><h2>{gone === 'mine' ? 'Your player is broken' : 'Crack receipt'}</h2><p>{gone === 'mine' ? 'The server will never play you this message again. The sender and the other listeners still have it.' : 'The message no longer exists. This receipt proves what was destroyed without playing it.'}</p>{gone !== 'mine' && r && <dl className="meta"><dt>Destroyed</dt><dd>{new Date(r.burnedAt).toLocaleString()}</dd><dt>Reason</dt><dd>{r.reason}</dd><dt>SHA-256 of ciphertext</dt><dd><Hex v={r.cipherHash} /></dd></dl>}<div><button onClick={onClose}>Close</button></div></article>; }
  const destroy = async () => { setFinal(true); result.current = breaking; if (breaking === 'all') result.current = await api.del(`/dispatches/${d.id}`); if (breaking === 'page' || breaking === 'timer') result.current = await api.post(`/dispatches/${d.id}/open`).catch(() => breaking); if (breaking === 'mine') await api.post(`/dispatches/${d.id}/burn-mine`); };
  return <section className="hear6"><div className="row between"><div className="row"><Portrait name={d.author.codename} size={56} /><p><strong>{d.mine ? 'You' : d.author.codename}</strong><br /><small>{new Date(d.createdAt).toLocaleString()}, to {TO[d.audience].toLowerCase()}</small></p></div>{d.expiresAt > 0 && <strong className="error">Cracks in {clock(d.expiresAt - now)}</strong>}</div>
    <div className={`crackbox ${breaking ? 'shaking' : ''}`}><Device box={box} title={d.title} from={`From ${d.mine ? 'you' : d.author.codename}`} text={d.body} voice={voice} at={tape.at} on={tape.on} onPlay={tape.toggle} disabled={!!breaking || used} />{breaking && <Shatter target={box} onFull={destroy} onFail={(m) => { setFinal(false); setBreaking(null); act.setError(m); }} onDone={() => { setGone(result.current ?? 'timer'); onGone(); }} />}</div>
    {tape.error && <p className="error" role="alert">{tape.error}</p>}{d.burning && <p><strong>This is the last play.</strong> The server has erased it already. The player cracks when the message ends or when you stop it.</p>}{limited && !d.burning && <p>{used ? 'This play is used. Open the message again to use the next one.' : `Opening it used one play. ${d.maxReads - d.reads} left after this one.`}</p>}{act.message}
    {words && <blockquote className="words6">{d.body}</blockquote>}
    <div className="row"><button aria-pressed={words} onClick={() => setWords(!words)}>{words ? 'Hide the words' : 'Show the words'}</button>{breaking ? !final && ['all', 'mine', 'page'].includes(breaking) && <button className="stop" onClick={() => setBreaking(null)}>Stop</button> : <>{!d.burning && <button onClick={onClose}>Close</button>}{d.burning ? <button className="burnit" onClick={() => crack('page')}>Crack the player</button> : <>{!d.mine && <button className="burnit" title="Removes it from your side only" onClick={() => crack('mine')}>Crack my copy</button>}{(d.mine || me.role === 'handler') && <button className="burnit" title="Destroys it in the database" onClick={() => crack('all')}>{d.audience === 'self' ? 'Crack it' : 'Crack for everyone'}</button>}</>}</>}</div>
    <dl className="meta"><dt>Sender seal</dt><dd>{d.seal.ok ? 'Valid ECDSA signature' : 'Not valid'}</dd><dt>Stored as</dt><dd>{d.cipher.length} ElGamal {d.cipher.length === 1 ? 'block' : 'blocks'}, never as sound</dd></dl></section>;
}

/* The studio: write, choose a mask, listen, send */
function Studio({ me, onSent, onCancel }) {
  const [f, setF] = useState({ title: '', body: '', audience: 'network', recipientId: '', maxReads: 0, timer: 0, priority: 'routine' }), [voice, setVoice] = useState(() => ({ ...disguise('courier'), place: 'radio' })), people = useLoad('/contacts'), act = useAction(), sample = f.body.trim() || 'The package has arrived. Trust nobody.', tape = useTape(sample, voice), box = useRef();
  useEffect(() => hush, []);
  const bind = (k) => ({ id: `voice-${k}`, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) }), wear = (mask) => { hush(); tick(); setVoice({ ...disguise(mask), place: voice.place }); };
  return <form className="form studio6" onSubmit={(e) => { e.preventDefault(); hush(); act.run(async () => { const r = await api.post('/dispatches', { ...f, voice }); onSent(r.id); }); }}><h2>New voice message</h2>
    <Field label="Title"><input autoComplete="off" required maxLength={80} {...bind('title')} /></Field>
    <Field label="What should the voice say?" hint={`${f.body.length} of ${MAX_VOICE} letters`}><textarea required maxLength={MAX_VOICE} rows={5} {...bind('body')} /></Field>
    <fieldset className="masks6"><legend>Choose a mask</legend>{Object.entries(MASKS).map(([k, m]) => <button type="button" key={k} aria-pressed={voice.mask === k} onClick={() => wear(k)}><svg viewBox="0 0 60 60" aria-hidden="true"><path d="M8 14Q30 4 52 14Q56 40 30 57Q4 40 8 14Z" /><path className="eye6" d="M15 25q7-6 12 1q-6 5-12-1zM45 25q-7-6-12 1q6 5 12-1z" /><path className="mouth6" d={{ baron: 'M20 42h20', courier: 'M22 41q8 5 16 0', doll: 'M27 41a3 3 0 1 0 6 0a3 3 0 1 0-6 0', machine: 'M20 38h20v6H20zM25 38v6M30 38v6M35 38v6', professor: 'M18 38q12-7 24 0M22 44h16', runner: 'M22 40q8 10 16 0z' }[k]} /></svg><strong>{m.name}</strong><small>{m.text}</small></button>)}</fieldset>
    <Field label="Noise behind the voice" hint="The listener's computer adds it"><select id="voice-place" value={voice.place} onChange={(e) => { hush(); setVoice({ ...voice, place: e.target.value }); }}>{Object.entries(PLACES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>
    <Device box={box} title={f.title || 'Test'} from="Listen before you send it" text={sample} voice={voice} at={tape.at} on={tape.on} onPlay={tape.toggle} />{tape.error && <p className="error" role="alert">{tape.error}</p>}
    <div className="row"><button type="button" onClick={() => wear(voice.mask)}>Change the disguise a little</button><small>Pitch {voice.pitch.toFixed(2)}, speed {voice.rate.toFixed(2)}. Each message sounds slightly different.</small></div>
    <div className="pair"><Field label="Send to"><select {...bind('audience')}>{Object.entries(TO).filter(([k]) => k !== 'handler' || me.hasHandler).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></Field>{f.audience === 'direct' && <Field label="Listener"><select required {...bind('recipientId')}><option value="">Choose a person</option>{people.data?.map((p) => <option key={p.id} value={p.id}>{p.codename}, {p.sector}</option>)}</select></Field>}
      <Field label="Crack after" hint="Your own plays do not count"><select {...bind('maxReads')}><option value={0}>No limit</option>{[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'play' : 'plays'}</option>)}</select></Field><Field label="Crack by timer"><select {...bind('timer')}><option value={0}>No timer</option><option value={60}>1 minute</option><option value={300}>5 minutes</option><option value={3600}>1 hour</option><option value={86400}>24 hours</option></select></Field><Field label="Priority"><select {...bind('priority')}><option value="routine">Routine</option><option value="urgent">Urgent</option><option value="flash">Flash</option></select></Field></div>
    {act.message}<div className="row"><button className="go big" disabled={act.busy}>{act.busy ? 'Encrypting…' : 'Encrypt and send'}</button><button type="button" onClick={onCancel}>Cancel</button></div></form>;
}
