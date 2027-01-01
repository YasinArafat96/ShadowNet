/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 6  ·  DEAD-MAN'S SWITCH  ·  screen for the operative            ║
   ║  EXTRA 14  ·  duress check-in with a second PIN                          ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import Envelope from '../lib/Envelope.jsx';
import Heart, { TONE, stageOf } from '../lib/Heart.jsx';
import { flatline, heartbeat, key as beep, isQuiet, scanned, setQuiet, thud, tick } from '../lib/sound.js';
import { Field, State, clock, useAction, useLoad, useNow } from '../lib/ui.jsx';
import Wall, { Letter } from './Wall.jsx';

export default function DeadMan({ me, refreshOps }) {
  const load = useLoad('/switch', 4000), mail = useLoad('/switch/inbox', 5000);
  return <div className="page"><header><h1>Dead-man switch</h1><p className="muted">{me.hasHandler ? 'If you stop checking in, your sealed letters go to the people you chose.' : 'The heartbeats of your operatives. A flat line means nobody heard from them in time.'}</p></header>
    {mail.data?.length > 0 && me.hasHandler && <section className="received-all"><h2>Letters released to you</h2>{mail.data.map((l) => <Letter key={l.id} l={l} from={l.from} />)}</section>}
    {me.hasHandler ? <State load={load}>{(s) => <Mine s={s} reload={async () => { await load.reload(); refreshOps(); }} />}</State> : <><div><Mute inline /></div><Wall sound /></>}</div>;
}

function Mute({ inline }) {
  const [off, setOff] = useState(isQuiet);
  return <button className={inline ? '' : 'mute'} aria-pressed={off} onClick={() => { setQuiet(!off); setOff(!off); }}>{off ? 'Sound is off' : 'Sound is on'}</button>;
}

const SAY = { calm: 'until your letters are released', low: 'left. Check in soon', red: 'left. Check in now', grace: 'last chance before release', dark: 'Your letters were released', off: 'The switch is off' };

function Mine({ s, reload }) {
  const now = useNow(250), stage = stageOf(s, now), left = stage === 'grace' ? s.dueAt + s.graceMs - now : s.dueAt - now, part = stage === 'grace' ? left / s.graceMs : left / s.intervalMs;
  const [kick, setKick] = useState(0), [ask, setAsk] = useState(null), [mode, setMode] = useState(s.armed || (s.hasPin && s.count) ? 'sealed' : 'edit'), [opened, setOpened] = useState(null), act = useAction(), sec = Math.ceil(left / 1000), beat = useRef();
  useEffect(() => { if (['red', 'grace'].includes(stage) && left < 60e3 && beat.current !== sec) { beat.current = sec; tick(stage === 'grace' || sec <= 10); } }, [sec, stage]);
  useEffect(() => { if (stage === 'dark') flatline(); }, [stage]);
  const send = (pin) => act.run(async () => { await api.post('/switch/checkin', { pin }); setAsk(null); scanned(); setKick((k) => k + 1); await reload(); }, 'Heartbeat received.');
  const off = (pin) => act.run(async () => { await api.put('/switch', { intervalMs: s.intervalMs, armed: false, pin }); setAsk(null); setMode(s.hasPin ? 'sealed' : 'edit'); await reload(); }, 'The switch is off.');
  // EXTRA 14: with a PIN, the letters come from the server only after the PIN.
  const open = (pin) => act.run(async () => { const { letters } = await api.post('/switch/open', { pin }); setAsk(null); setOpened({ letters, pin }); setMode('edit'); });
  const close = () => { setOpened(null); setMode('sealed'); };
  const asks = { off: ['PIN to turn it off', off], open: ['PIN to open the letters', open], checkin: ['Check-in PIN', send] }[ask];
  return <>
    <section className={`monitor ${stage}`} style={{ '--tone': TONE[stage] }}>
      <Heart stage={stage} kick={kick} onBeat={heartbeat} />
      {kick > 0 && <div className="wave" key={kick} aria-hidden="true"><i /><i /><i /></div>}
      <Ring part={stage === 'dark' || stage === 'off' ? 0 : part} stage={stage}><strong className={left >= 3600e3 && stage !== 'dark' && stage !== 'off' ? 'long' : ''}>{stage === 'off' ? 'Off' : stage === 'dark' ? 'Dark' : clock(left + 999)}</strong><span>{SAY[stage]}</span></Ring>
      {s.armed && <Scanner stage={stage} busy={act.busy} onDone={() => (s.hasPin ? setAsk('checkin') : send())} />}
      <Mute />
    </section>
    {act.message}
    {ask && <Keypad busy={act.busy} error={act.error} label={asks[0]} onCancel={() => { setAsk(null); act.setError(''); }} onPin={asks[1]} />}
    {mode === 'edit' ? <Letters s={opened ? { ...s, letters: opened.letters } : s} pin={opened?.pin} onSaved={async () => { setOpened(null); setMode('sealing'); setTimeout(thud, 1500); await reload(); setTimeout(() => setMode('sealed'), 3400); }} onCancel={s.armed || opened ? close : null} />
      : <section className="desk-letters"><h2>{stage === 'dark' ? 'Released letters' : 'Sealed letters'}</h2><div className="envelopes">{(s.hasPin ? Array.from({ length: s.count }, (_, i) => ({ id: i, title: `Letter ${i + 1}`, name: 'someone you chose' })) : s.letters).map((l, i) => <Envelope key={l.id ?? i} title={l.title} to={l.name ?? (l.to === 'handler' ? 'your handler' : 'an operative')} mode={stage === 'dark' ? 'cracked' : mode} delay={i * 0.25} />)}</div>
        <div className="row"><button onClick={() => (s.hasPin ? setAsk('open') : setMode('edit'))}>Open and edit</button>{s.armed && <button disabled={act.busy} onClick={() => (s.hasPin ? setAsk('off') : off())}>Turn it off</button>}</div>{s.hasPin && <p className="muted">Titles, readers and texts stay hidden until you enter your PIN.</p>}</section>}
    <History log={s.log} />
  </>;
}

// The ring empties like the clock of a bomb.
function Ring({ part, stage, children }) {
  const k = Math.max(0, Math.min(1, part)), a = k * 2 * Math.PI - Math.PI / 2;
  return <div className="ring"><svg viewBox="-110 -110 220 220" aria-hidden="true">{Array.from({ length: 72 }, (_, i) => <line key={i} y1="-104" y2={i % 6 ? -98 : -93} transform={`rotate(${i * 5})`} className={i / 72 <= k ? 'lit' : ''} />)}<circle r="84" className="track" /><circle r="84" className="burn" pathLength="100" strokeDasharray={`${k * 100} 100`} transform="rotate(-90)" />{k > 0.002 && stage !== 'off' && <circle cx={84 * Math.cos(a)} cy={84 * Math.sin(a)} r="7" className="spark" />}</svg><div role="timer">{children}</div></div>;
}

// Press and hold: the light must pass over the whole print.
function Scanner({ stage, busy, onDone }) {
  const cv = useRef(), hold = useRef(false), done = useRef(onDone), [state, setState] = useState('idle'); done.current = onDone;
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d'), u = 2, W = (c.width = 180 * u), H = (c.height = 220 * u), rnd = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5; return x - Math.floor(x); }; let raf, last = 0, p = 0;
    const draw = (t) => {
      raf = requestAnimationFrame(draw); const dt = Math.min(60, last ? t - last : 16); last = t;
      p = hold.current ? Math.min(1, p + dt / 1300) : Math.max(0, p - dt / 420); if (p >= 1 && hold.current) { hold.current = false; setState('done'); setTimeout(() => setState('idle'), 1400); done.current(); }
      const tone = getComputedStyle(c).color; g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineWidth = 3.1 * u; const cx = W / 2, cy = H / 2, line = p > 0 ? p * H : ((t / 2600) % 1) * H;
      for (let i = 1; i <= 12; i++) for (let k = 0; k < 40; k++) { if (rnd(i * 47 + Math.floor(k / 4)) < 0.15) continue; const pt = (q) => { const r = (i / 12) * W * 0.44 * (1 + 0.05 * Math.sin(q * 3 + i * 0.6)); return [cx + Math.cos(q) * r * 0.86, cy + Math.sin(q) * r * 1.2 + (1 - i / 12) * 14 * u]; }, a = pt((k / 40) * 6.2832), b = pt(((k + 1) / 40) * 6.2832), lit = p > 0 && a[1] < line; g.strokeStyle = lit ? '#fff4d6' : tone; g.globalAlpha = lit ? 1 : 0.35 + 0.5 * Math.max(0, 1 - Math.abs(a[1] - line) / (26 * u)); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
      g.globalAlpha = p > 0 ? 1 : 0.6; g.fillStyle = '#fff'; g.shadowColor = tone; g.shadowBlur = 20 * u; g.fillRect(0, line - u, W, 2 * u); g.shadowBlur = 0;
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, []);
  const go = () => { if (!busy && state !== 'done') { hold.current = true; setState('scan'); } }, stop = () => { if (hold.current) { hold.current = false; setState('early'); setTimeout(() => setState((x) => (x === 'early' ? 'idle' : x)), 1500); } };
  return <button type="button" className={`scanner ${state}`} aria-label="Hold to check in" onPointerDown={go} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); go(); } }} onKeyUp={stop}><canvas ref={cv} /><span>{busy ? 'Sending…' : { idle: stage === 'dark' ? 'Hold to come back' : 'Hold to check in', scan: 'Scanning…', early: 'Keep holding', done: 'Accepted' }[state]}</span></button>;
}

/* EXTRA 14: one keypad for both PINs. Nothing here shows which one was typed. */
function Keypad({ label, busy, error, onPin, onCancel }) {
  const [pin, setPin] = useState(''), add = (d) => { beep(); setPin((p) => (p + d).slice(0, 8)); };
  useEffect(() => { if (error) setPin(''); }, [error]);
  useEffect(() => { const f = (e) => { if (/^\d$/.test(e.key)) add(e.key); else if (e.key === 'Backspace') setPin((p) => p.slice(0, -1)); else if (e.key === 'Escape') onCancel(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  return <div className="veil"><form className="keypad" role="dialog" aria-modal="true" aria-label={label} onSubmit={(e) => { e.preventDefault(); if (pin.length >= 4) onPin(pin); }}>
    <h2>{label}</h2><div className="pips" role="status" aria-label={`${pin.length} digits`}>{Array.from({ length: Math.max(4, pin.length) }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="pad">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button type="button" key={n} onClick={() => add(String(n))}>{n}</button>)}<button type="button" onClick={() => setPin(pin.slice(0, -1))} aria-label="Delete">⌫</button><button type="button" onClick={() => add('0')}>0</button><button className="go" disabled={busy || pin.length < 4}>{busy ? '…' : 'OK'}</button></div>
    <button type="button" className="link" onClick={onCancel}>Cancel</button></form></div>;
}

function Letters({ s, pin = '', onSaved, onCancel }) {
  const people = useLoad('/contacts'), [list, setList] = useState(s.letters.length ? s.letters : [{ to: 'handler', title: 'If I go dark', body: '' }]), [f, setF] = useState({ intervalMs: s.intervalMs, pin, newPin: '', newDuress: '' }), act = useAction();
  const edit = (i, k) => (e) => setList(list.map((l, n) => (n === i ? { ...l, [k]: e.target.value } : l))), bind = (k) => ({ id: `sw-${k}`, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const submit = (e) => { e.preventDefault(); act.run(async () => { await api.put('/switch', { ...f, letters: list, armed: true }); await onSaved(); }); };
  return <form className="form" onSubmit={submit}>
    <h2>Your letters</h2>
    {list.map((l, i) => <div className="draft" key={i}><div className="pair"><Field label="For"><select id={`sw-to-${i}`} value={l.to} onChange={edit(i, 'to')}><option value="handler">My handler</option>{people.data?.filter((p) => p.role !== 'handler').map((p) => <option key={p.id} value={p.id}>{p.codename}, {p.sector}</option>)}</select></Field><Field label="Title"><input autoComplete="off" id={`sw-title-${i}`} maxLength={120} value={l.title} onChange={edit(i, 'title')} /></Field></div>
      <textarea id={`sw-body-${i}`} aria-label={`Letter ${i + 1}`} required rows={5} maxLength={4000} value={l.body} onChange={edit(i, 'body')} />{list.length > 1 && <div><button type="button" onClick={() => setList(list.filter((_, n) => n !== i))}>Remove this letter</button></div>}</div>)}
    {list.length < 4 && <div><button type="button" onClick={() => setList([...list, { to: people.data?.find((p) => p.role !== 'handler')?.id ?? 'handler', title: '', body: '' }])}>Add a letter for someone else</button></div>}
    <div className="pair"><Field label="Check in every" hint="A warning email is sent at 25% and at 10% of the time left"><select {...bind('intervalMs')}><option value={60e3}>1 minute (for a demo)</option><option value={3600e3}>1 hour</option><option value={12 * 3600e3}>12 hours</option><option value={24 * 3600e3}>24 hours</option><option value={72 * 3600e3}>3 days</option></select></Field>
      {s.hasPin && !pin && <Field label="Current check-in PIN"><input required type="password" inputMode="numeric" autoComplete="off" maxLength={8} {...bind('pin')} /></Field>}</div>
    <div className="section"><h3>{s.hasPin ? 'Change your PINs' : 'Protect it with two PINs'}</h3><p className="muted">If someone forces you to check in, use the second PIN. The screen looks exactly the same, but your handler is warned, and your letters stay locked until you check in with the real PIN.</p>
      <div className="pair"><Field label="Check-in PIN" hint="4 to 8 digits. Leave both empty for no change"><input type="password" inputMode="numeric" autoComplete="off" maxLength={8} {...bind('newPin')} /></Field><Field label="Duress PIN" hint="Must be different"><input type="password" inputMode="numeric" autoComplete="off" maxLength={8} {...bind('newDuress')} /></Field></div></div>
    {act.message}<div className="row"><button className="go" disabled={act.busy}>{act.busy ? 'Encrypting…' : 'Seal the letters and arm'}</button>{onCancel && <button type="button" onClick={onCancel}>Cancel</button>}</div>
  </form>;
}

const KIND = { 'on time': 'On time', late: 'Late, in the grace period', missed: 'Came back after going dark', dark: 'Went dark', armed: 'Switch armed', off: 'Switch turned off' };
function History({ log }) {
  if (!log.length) return null;
  const beats = log.filter((x) => ['on time', 'late', 'dark'].includes(x.kind)); let run = 0; for (let i = beats.length - 1; i >= 0 && beats[i].kind === 'on time'; i--) run++;
  return <section className="section"><h2>Check-in history</h2>{run > 1 && <p>{run} check-ins on time in a row.</p>}<ol className="beats">{[...log].reverse().map((x, i) => <li key={i} className={x.kind.replace(' ', '-')}><i /><div><strong>{KIND[x.kind]}</strong><small>{new Date(x.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small></div></li>)}</ol></section>;
}
