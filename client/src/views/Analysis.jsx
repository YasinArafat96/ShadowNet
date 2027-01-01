/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 2  ·  CRYPTANALYSIS LAB: THE CODEBREAKING ROOM                    ║
   ║  Track a signal, intercept it, read the evidence, choose the attack.     ║
   ║  Then the same attack runs against ShadowNet itself. The attacks are in                 ║
   ║  shared/crypto/cryptanalysis.js. Everything runs in this browser.        ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useMemo, useRef, useState } from 'react';
import { SECTORS } from '../../../shared/sectors.js';
import { ATTACKS, LIST, finish, puzzle } from '../../../shared/crypto/cryptanalysis.js';
import { randomHex } from '../../../shared/crypto/index.js';
import { api, localTrace } from '../lib/api.js';
import { drawAttack } from '../lib/attackArt.js';
import { CASES } from '../lib/cases.js';
import Globe from '../lib/Globe.jsx';
import { BAND, SIGNALS } from '../lib/signals.js';
import { isStill } from '../lib/motion.js';
import Safe from '../lib/Safe.jsx';
import { flatline, latch, scanned, thud, tick } from '../lib/sound.js';
import { Field, Hex, Tabs, clock, useAction, useNow } from '../lib/ui.jsx';

const LIMIT = 10e3, REPLAY = 3400, IDS = Object.keys(CASES), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const howLong = (ms) => (ms < 10 ? `${ms.toFixed(1)} ms` : ms < 1000 ? `${Math.round(ms)} ms` : ms < 60e3 ? `${(ms / 1000).toFixed(1)} s` : ms < 3600e3 ? `${Math.round(ms / 60e3)} min` : ms < 86400e3 ? `${(ms / 3600e3).toFixed(1)} hours` : `${Math.round(ms / 86400e3).toLocaleString()} days`);
const KEEP = 'shadownet.lab', load = () => { try { return JSON.parse(localStorage.getItem(KEEP)) ?? {}; } catch { return {}; } }, keep = (v) => { try { localStorage.setItem(KEEP, JSON.stringify(v)); } catch { /* private window */ } };

// Runs a generator in small slices, so that the page stays alive.
async function pursue(gen, { limit, alive, onTick }) {
  const from = performance.now(); let cpu = 0, steps = 0, shown = 0;
  for (;;) {
    const t = performance.now(); let out; do { out = gen.next(); } while (!out.done && performance.now() - t < 11);
    cpu += performance.now() - t; if (!alive()) return null;
    if (out.done) return { ...out.value, ms: cpu, rate: out.value.steps / (cpu / 1000) };
    steps = out.value; if (cpu - shown > 90) { shown = cpu; onTick(steps, cpu); }
    if (performance.now() - from > limit) return { broken: false, timeout: true, steps, ms: performance.now() - from, rate: steps / (cpu / 1000) };
    await wait(0);
  }
}

export default function Analysis() {
  const [tab, setTab] = useState('cases'), [score, setScore] = useState(load);
  const count = (side, want) => IDS.filter((i) => score[`${i}.${side}`] === want).length;
  const mark = (id, own, broken) => setScore((s) => { const next = { ...s, [`${id}.${own ? 'own' : 'weak'}`]: broken ? 'broken' : 'held' }; keep(next); return next; });
  return <div className="page codelab"><header><h1>Analysis lab</h1><p className="muted">Track a rival signal, catch it, find its mistake and break it. Then try the same attack on ShadowNet.</p></header>
    <div className="cl-score"><div><b>{count('weak', 'broken')}<i>/9</i></b><span>rival stations broken</span></div><div className="good"><b>{count('own', 'held')}<i>/9</i></b><span>attacks that ShadowNet held</span></div>{Object.keys(score).length > 0 && <button onClick={() => { setScore({}); keep({}); }}>Clear the board</button>}</div>
    <Tabs label="Analysis lab" value={tab} onChange={setTab} items={[['cases', 'Signals'], ['grow', 'Bigger keys'], ['puzzle', 'Break it yourself']]} />
    {tab === 'cases' ? <Cases score={score} mark={mark} /> : tab === 'grow' ? <Growth /> : <Puzzle />}
  </div>;
}

const STAGES = [['track', 'Track'], ['intercept', 'Intercept'], ['choose', 'Choose the attack'], ['attack', 'Attack']];
const POSTS = ['Istanbul', 'Singapore', 'Lisbon', 'Nairobi'];
function Cases({ score, mark }) {
  const [stage, setStage] = useState('track'), [id, setId] = useState(null), [own, setOwn] = useState(false), [words, setWords] = useState(() => Object.fromEntries(IDS.map((i) => [i, CASES[i].secret[0]]))), [caught, setCaught] = useState(null), [far, setFar] = useState(0), act = useAction(), me = useRef(null), turn = useRef(0);
  const go = (s) => { setStage(s); setFar((n) => Math.max(n, STAGES.findIndex(([k]) => k === s))); };
  const person = async (which) => {
    if (!me.current) { const list = await api.get('/keys'), pick = (k) => list.find((x) => x.kind === k && x.status === 'active')?.pub; if (!pick('RSA')) throw new Error('Your keys are not available right now.'); me.current = { rsa: pick('RSA'), elgamal: pick('ELGAMAL'), ecc: pick('ECC') }; }
    if (which !== 'nonce') return me.current; const digests = [randomHex(32), randomHex(32)], { sigs } = await api.post('/drops/sign', { digests }); return { ...me.current, seals: digests.map((digest, i) => ({ digest, sig: sigs[i] })) };
  };
  // Makes the target ONCE. The same captured values are shown, examined and attacked.
  const intercept = (which = id, ours = own, word = words[which]) => act.run(async () => {
    const mine = ++turn.current, c = CASES[which]; setCaught(null); setOwn(ours); go('intercept');
    if (c.only && !c.only.test(word)) throw new Error(c.rule); if (!word.trim()) throw new Error('Type a message first.');
    await wait(80); const needs = ours || which === 'padding' ? await person(which) : null, target = ours ? ATTACKS[which].own(word, needs) : ATTACKS[which].weak(word, undefined, needs), s = SIGNALS[which];
    if (turn.current === mine) setCaught({ n: mine, target, word, lines: s.packet(target, word), clues: s.clues(target, ours, word) });
  });
  const found = (which) => { if (which !== id) { setCaught(null); setFar(0); } setId(which); setOwn(false); };
  const home = () => { turn.current++; setCaught(null); setOwn(false); setFar(0); setId(null); setStage('track'); };
  const at = STAGES.findIndex(([k]) => k === stage), top = useRef(), first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } top.current?.scrollIntoView({ block: 'start', behavior: isStill() ? 'auto' : 'smooth' }); }, [stage, own]);
  return <>
    <div className="cl-path" ref={top}><ol>{STAGES.map(([k, name], i) => <li key={k} className={i < at ? 'past' : ''}><button aria-current={k === stage ? 'step' : undefined} disabled={i > far || (i > 1 && !caught) || (own && k === 'choose')} onClick={() => setStage(k)}><b>{i + 1}</b>{name}</button></li>)}</ol>{id && stage !== 'track' && <p><strong>{own ? 'ShadowNet' : SIGNALS[id].name}</strong> {own ? 'our own signal' : `${SIGNALS[id].city}, ${SIGNALS[id].mhz.toFixed(2)} MHz`}</p>}</div>
    {stage === 'track' && <Radio id={id} score={score} onFound={found} onNext={() => intercept(id, false)} />}
    {stage === 'intercept' && <Caught id={id} own={own} caught={caught} act={act} word={words[id]} onWord={(w) => { setWords({ ...words, [id]: w }); intercept(id, own, w); }} onSide={(v) => intercept(id, v)} onNext={() => go(own ? 'attack' : 'choose')} />}
    {stage === 'choose' && caught && <Choose id={id} clues={caught.clues} onRight={() => go('attack')} />}
    {stage === 'attack' && caught && <Attack key={`${caught.n}`} id={id} own={own} target={caught.target} mark={mark} onOther={() => intercept(id, !own)} onHome={home} />}
  </>;
}

/* STEP 1: turn the dial until a signal is clear. Three posts then find the place. */
function Radio({ id, score, onFound, onNext }) {
  const cv = useRef(), dial = useRef({ f: id ? SIGNALS[id].mhz : 4.4, goal: null, lock: 0, on: id }), [mhz, setMhz] = useState(dial.current.f), [locked, setLocked] = useState(id), [power, setPower] = useState(0), cb = useRef(onFound); cb.current = onFound;
  const s = locked && SIGNALS[locked], known = (i) => score[`${i}.weak`] === 'broken';
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d'), W = (c.width = 1200), H = (c.height = 300), still = isStill(), X = (f) => ((f - BAND[0]) / (BAND[1] - BAND[0])) * W, falls = document.createElement('canvas'), w = falls.getContext('2d'); falls.width = 400; falls.height = 90; let raf, last = 0, row = 0, shown = 0;
    const level = (f, t) => { let v = 0.1 + Math.random() * 0.13; for (const i of IDS) { const d = Math.abs(f - SIGNALS[i].mhz); if (d < 0.3) v += Math.exp(-((d / 0.055) ** 2)) * (0.62 + 0.22 * Math.sin(t / 130 + SIGNALS[i].mhz * 9)); } return v; };
    const draw = (now) => {
      raf = requestAnimationFrame(draw); if (now - last < 33) return; const dt = Math.min(80, now - last); last = now; const d = dial.current;
      if (d.goal != null) { d.f += (d.goal - d.f) * (still ? 1 : 1 - Math.exp(-dt / 190)); if (Math.abs(d.goal - d.f) < 0.004) { d.f = d.goal; d.goal = null; } setMhz(d.f); }
      const near = IDS.map((i) => [i, Math.abs(SIGNALS[i].mhz - d.f)]).sort((a, b) => a[1] - b[1])[0], p = Math.max(0, 1 - near[1] / 0.16);
      if (Math.abs(p - shown) > 0.03 || (p === 0 && shown)) { shown = p; setPower(p); }
      if (d.on && d.on !== near[0] || p < 0.25) { if (d.on) { d.on = null; setLocked(null); } } if (!d.on && p > 0.72 && d.goal == null) { d.lock += dt; if (d.lock > (still ? 60 : 650)) { d.on = near[0]; d.lock = 0; setLocked(near[0]); scanned(); cb.current(near[0]); } } else if (!d.on) d.lock = 0;
      if (++row % 2 === 0) { w.drawImage(falls, 0, 0, 400, 89, 0, 1, 400, 89); for (let x = 0; x < 400; x++) { const v = Math.min(1, level(BAND[0] + (x / 400) * (BAND[1] - BAND[0]), now)); w.fillStyle = `rgb(${v * v * 255},${40 + v * 200},${60 + v * 90})`; w.fillRect(x, 0, 1, 1); } }
      g.fillStyle = '#031512'; g.fillRect(0, 0, W, H); g.drawImage(falls, 0, 150, W, 150); g.strokeStyle = '#8ff0d01c'; g.lineWidth = 1; g.fillStyle = '#a5c4c0'; g.font = '500 17px "IBM Plex Mono",Consolas,monospace'; g.textAlign = 'center'; for (let m = 2; m <= 12; m++) { g.beginPath(); g.moveTo(X(m), 0); g.lineTo(X(m), 150); g.stroke(); if (m > 2) g.fillText(m, X(m), 20); }
      g.strokeStyle = '#8ff0d0'; g.lineWidth = 2; g.shadowColor = '#37e0ac'; g.shadowBlur = 10; g.beginPath(); for (let x = 0; x <= W; x += 3) { const y = 146 - Math.min(1, level(BAND[0] + (x / W) * (BAND[1] - BAND[0]), now)) * 112; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.shadowBlur = 0;
      const x = X(d.f); g.fillStyle = d.on ? '#ffc76633' : '#ffffff14'; g.fillRect(x - 14, 0, 28, H); g.fillStyle = d.on ? '#ffc766' : '#fff'; g.fillRect(x - 1.5, 0, 3, H);
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, []);
  const tune = (f, slow) => { const d = dial.current; if (slow) { d.on = null; setLocked(null); d.goal = f; tick(); } else { d.goal = null; d.f = f; setMhz(f); } };
  const drag = (e) => { if (e.type === 'pointermove' && !e.buttons) return; const r = cv.current.getBoundingClientRect(); tune(Math.max(BAND[0], Math.min(BAND[1], BAND[0] + ((e.clientX - r.left) / r.width) * (BAND[1] - BAND[0])))); };
  const posts = useMemo(() => POSTS.filter((c) => c !== s?.city).slice(0, 3), [locked]), look = useMemo(() => ({ at: s ? SECTORS[s.city] : [25, 30], zoom: s ? 1.25 : 1 }), [locked]), marks = useMemo(() => [...posts.map((c) => ({ sector: c, at: SECTORS[c], agents: 1, threat: 'green' })), ...(s ? [{ sector: s.city, at: SECTORS[s.city], agents: 1, threat: 'crimson' }] : [])], [locked]), lines = useMemo(() => (s ? posts.map((c) => ({ from: SECTORS[c], to: SECTORS[s.city] })) : []), [locked]);
  return <><p>A rival network is on the air. Each station made <strong>one real mistake</strong> with its cryptography. Find a signal, catch it, and work out what went wrong.</p>
    <div className="cl-radio"><div className="cl-screen"><canvas ref={cv} style={{ aspectRatio: '4/1', cursor: 'ew-resize', touchAction: 'none' }} onPointerDown={drag} onPointerMove={drag} aria-hidden="true" /><i aria-hidden="true" /></div>
      <div className="cl-dial"><strong>{mhz.toFixed(2)}<small> MHz</small></strong><label><span>Tune the radio</span><input id="lab-dial" type="range" min={BAND[0]} max={BAND[1]} step="0.01" value={mhz} onChange={(e) => tune(+e.target.value)} /></label><div className="cl-power" role="status"><i style={{ width: `${power * 100}%` }} /><span>{locked ? 'Signal locked' : power > 0.15 ? 'Something is there. Tune slowly' : 'Only noise'}</span></div></div></div>
    <div className="cl-found"><section><h2>Signals on the air</h2><p className="muted">Click one and the radio tunes itself, or search with the dial.</p><ul>{[...IDS].sort((a, b) => SIGNALS[a].mhz - SIGNALS[b].mhz).map((i) => <li key={i}><button aria-pressed={locked === i} onClick={() => tune(SIGNALS[i].mhz, true)}><b>{SIGNALS[i].mhz.toFixed(2)}</b><span>{known(i) || locked === i ? SIGNALS[i].name : 'Unknown station'}</span>{known(i) && <em className="broken">Broken</em>}{score[`${i}.own`] === 'held' && <em className="held">We held</em>}</button></li>)}</ul></section>
      <section className="cl-fix"><Globe stations={marks} routes={lines} look={look} scale={0.42} start={30} />{s ? <div className="cl-card" key={locked}><small>Three listening posts agree</small><h2>{s.name}, {s.city}</h2><p>{s.does}</p><button className="go" onClick={onNext}>Intercept the signal</button></div> : <p className="cl-card muted">Lock a signal, and three of our posts will find where it comes from.</p>}</section></div></>;
}

/* STEP 2: what the radio caught, and what an analyst can see in it */
function Caught({ id, own, caught, act, word, onWord, onSide, onNext }) {
  const c = CASES[id], s = SIGNALS[id], [text, setText] = useState(word), bad = caught?.clues.filter((x) => x.bad) ?? [];
  useEffect(() => { if (!caught || isStill()) return; let n = 0; const t = setInterval(() => { tick(); if (++n > 7) clearInterval(t); }, 150); return () => clearInterval(t); }, [caught?.n]);
  return <><div className="cl-target" role="radiogroup" aria-label="Whose signal">{[[false, s.name, `Rival station in ${s.city}`], [true, 'ShadowNet', 'Our own signal, for comparison']].map(([v, h, t]) => <button key={h} role="radio" aria-checked={own === v} className={v ? 'ours' : ''} disabled={act.busy} onClick={() => own !== v && onSide(v)}><strong>{h}</strong><small>{t}</small></button>)}</div>{act.message}
    <div className="cl-desk even"><section className="cl-tape"><h2>What we caught</h2>{!caught ? <p>{act.busy ? 'Receiving…' : 'Nothing yet.'}</p> : <dl key={caught.n}>{caught.lines.map(([k, v], i) => <div key={k} style={{ '--d': `${i * 0.28}s` }}><dt>{k}</dt><dd>{v.length > 132 ? `${v.slice(0, 120)}… (${v.length} digits)` : v}</dd></div>)}</dl>}<p className="end">Everything here is public. The enemy could see it too.</p></section>
      <section className="cl-panel"><h2>What it tells us</h2>{caught && <ul className="cl-clues" key={caught.n}>{caught.clues.map((x, i) => <li key={x.name} className={x.bad ? 'bad' : 'ok'} style={{ '--d': `${0.7 + i * 0.35}s` }}><i aria-hidden="true">{x.bad ? '!' : '✓'}</i><div><small>{x.name}</small><strong>{x.value}</strong><span>{x.note}</span></div></li>)}</ul>}
        {caught && <p className="cl-verdict">{own ? 'No mistake found. The enemy has nothing to start from, but let them try.' : bad.length ? `The mistake: ${c.mistake}` : ''}</p>}<div><button className="go" disabled={!caught || act.busy} onClick={onNext}>{own ? 'Attack it anyway' : 'Choose the attack'}</button></div>
        {(!own || ['padding', 'hastad', 'password', 'timing'].includes(id)) && <details><summary>Is this real? Change what they send</summary><form className="form" onSubmit={(e) => { e.preventDefault(); onWord(text); }}><Field label={c.label ?? 'Their secret message'} hint={c.hint ?? 'New weak keys are made, and the attack must find your text without being told'}><input id="lab-secret" autoComplete="off" spellCheck={false} maxLength={c.secret[1]} value={text} onChange={(e) => setText(c.upper ? e.target.value.toUpperCase() : e.target.value)} /></Field><div><button disabled={act.busy}>Send and intercept again</button></div></form></details>}</section></div></>;
}

/* STEP 3: the evidence decides which attack fits */
function Choose({ id, clues, onRight }) {
  const [wrong, setWrong] = useState([]), at = IDS.indexOf(id), tools = useMemo(() => [id, IDS[(at + 2) % 9], IDS[(at + 5) % 9]].sort((a, b) => (a.length * 7 + at) % 5 - (b.length * 7 + at) % 5), [id]), bad = clues.filter((x) => x.bad), last = wrong.at(-1);
  return <><section className="cl-panel"><h2>The evidence</h2><ul className="cl-clues">{bad.map((x) => <li key={x.name} className="bad"><i aria-hidden="true">!</i><div><small>{x.name}</small><strong>{x.value}</strong><span>{x.note}</span></div></li>)}</ul></section>
    <h2>Which attack fits?</h2><div className="cl-tools">{tools.map((k) => <button key={k} disabled={wrong.includes(k)} onClick={() => { if (k === id) { latch(); onRight(); } else { flatline(); setWrong([...wrong, k]); } }}><strong>{CASES[k].name}</strong><small>Needs {SIGNALS[k].needs}.</small></button>)}</div>
    {last && <p className="error" role="alert">Not this one. {CASES[last].name} needs {SIGNALS[last].needs}. Look at the evidence again.</p>}<div><button onClick={onRight}>Show me the right one</button></div></>;
}

/* STEP 4: the attack itself, on exactly the values that were caught */
function Attack({ id, own, target, mark, onOther, onHome }) {
  const [phase, setPhase] = useState('idle'), [live, setLive] = useState(null), [r, setR] = useState(null), [step, setStep] = useState(null), act = useAction(), cv = useRef(), show = useRef({ p: 0 }), job = useRef(0), c = CASES[id], story = r && c.story(r);
  useEffect(() => () => { job.current++; }, []);
  // The picture. show.current tells it how far the attack is.
  useEffect(() => {
    let raf, timer; const still = isStill(), draw = () => { const s = show.current, now = performance.now(); if (s.from != null) s.p = Math.min(s.top ?? 1, (now - s.from) / s.ms); else if (s.goal != null) s.p += (s.goal - s.p) * (still ? 1 : 0.07); if (cv.current) drawAttack(cv.current, id, { p: s.p, t: still ? 1 : now / 1000, held: own, r: s.r, live: s.live }); };
    if (still) { draw(); timer = setInterval(draw, 250); } else { const loop = () => { draw(); raf = requestAnimationFrame(loop); }; loop(); }
    return () => { cancelAnimationFrame(raf); clearInterval(timer); };
  }, [id, own]);
  const reset = () => { job.current++; setPhase('idle'); setR(null); setStep(null); setLive(null); act.setError(''); show.current = { p: 0 }; };
  const run = (then) => act.run(async () => {
    reset(); const mine = ++job.current, alive = () => job.current === mine;
    try {
      setPhase('run'); await wait(60); const t = localTrace(`Attack: ${c.name}`), began = performance.now();
      show.current = { p: 0, from: began, ms: own ? LIMIT * 1.05 : 60e3, top: 0.97 };
      const out = await pursue(ATTACKS[id].solve(target), { limit: LIMIT, alive, onTick: (steps, cpu) => { setLive({ steps, ms: cpu }); show.current.live = steps / (cpu / 1000); } }); if (!out || !alive()) return;
      if (out.timeout) out.why = id === 'password' ? `Stopped after 10 seconds. At this speed, the whole list of ${LIST.toLocaleString()} guesses takes about ${howLong((LIST / out.rate) * 1000)}, and it must start again for every single person.` : `Stopped after 10 seconds. It would need ${c.need}.`;
      // Quick results are played again slowly, so that a person can follow them.
      const quick = isStill() || then ? 0 : out.broken || out.final ? REPLAY : 0; if (quick) { show.current = { p: 0, from: performance.now(), ms: quick, r: out }; const beat = setInterval(() => alive() && tick(), 420); await wait(quick); clearInterval(beat); } if (!alive()) return;
      t.trace(own ? 'ATTACK on ShadowNet' : 'ATTACK on a rival station', c.name, { ...out.log, steps: out.steps, status: out.broken ? 'BROKEN' : 'HELD' }); t.done();
      show.current = { p: 1, r: out }; setR(out); setPhase(out.broken ? 'broken' : 'held'); mark(id, own, out.broken); if (then) then(out); else if (out.broken) { latch(); setTimeout(thud, 700); } else flatline();
    } catch (e) { if (alive()) setPhase('idle'); throw e; }
  });
  const goStep = (i, out = r) => { if (step == null) cv.current?.scrollIntoView({ block: 'start', behavior: isStill() ? 'auto' : 'smooth' }); setStep(i); show.current = { p: i ? show.current.p : 0, goal: c.story(out)[i][3], r: out }; };
  const walk = () => (r ? goStep(0) : run((out) => goStep(0, out))), busy = phase === 'run' || act.busy, s = SIGNALS[id];
  return <>
    <div className="cl-desk">
      <section className="cl-left">
        <div className={`cl-screen ${phase}`}><canvas ref={cv} role="img" aria-label={`Moving picture of the attack: ${c.name}`} /><i aria-hidden="true" />{phase === 'run' && <span className="cl-live">{live ? `${live.steps.toLocaleString()} steps, ${howLong(live.ms)}` : 'Starting…'}</span>}</div>
        {step != null && story && <section className="cl-steps" aria-live="polite"><ol>{story.map((x, i) => <li key={i}><button aria-label={`Step ${i + 1}`} aria-current={i === step ? 'step' : undefined} onClick={() => goStep(i)}>{i + 1}</button></li>)}</ol><div><h2>{story[step][0]}</h2><p>{story[step][1]}</p>{story[step][2] && <code>{story[step][2]}</code>}</div><div className="row"><button disabled={!step} onClick={() => goStep(step - 1)}>Back</button><button className="go" onClick={() => (step < story.length - 1 ? goStep(step + 1) : (setStep(null), (show.current = { p: 1, r })))}>{step < story.length - 1 ? 'Next step' : 'Finish'}</button></div></section>}
        <div className="cl-panel"><h2>{c.name}</h2><p>{c.idea}</p>{c.note && <p className="muted">{c.note}</p>}{act.message}<div className="row"><button className={r ? '' : 'go'} disabled={busy} onClick={() => run()}>{phase === 'run' ? 'Attacking…' : r ? 'Attack again' : 'Run the attack'}</button>{phase === 'run' ? <button onClick={reset}>Stop</button> : <button disabled={busy} onClick={walk}>Step by step</button>}</div>
          {r && <div className="cl-next"><button className="go" onClick={own ? onHome : onOther}>{own ? 'Find another signal' : 'Now attack ShadowNet in the same way'}</button><button onClick={own ? onOther : onHome}>{own ? `Back to ${s.name}` : 'Find another signal'}</button></div>}</div>
      </section>
      <aside className="cl-right"><Safe state={phase} secret={phase === 'broken' ? r.secret : ''} />{(phase === 'broken' || phase === 'held') && <b className={`cl-stamp ${phase}`}>{phase === 'broken' ? 'Broken' : 'Held'}</b>}
        {r && <div className="cl-result" role="status"><p className="cl-time">{howLong(r.ms)}</p><p>{phase === 'broken' ? `${r.steps.toLocaleString()} steps to break it.${step == null && r.ms < 2000 && !isStill() ? ' The picture was slowed down so that you could follow it.' : ''}` : r.why}</p></div>}</aside>
    </div>
    {r && <article className="paper cl-report"><h2>Case report: {own ? 'ShadowNet' : s.name}</h2><dl><dt>Signal</dt><dd>{own ? `Our own. ${c.own}.` : `${s.mhz.toFixed(2)} MHz from ${s.city}. ${s.does}`}</dd><dt>Attack used</dt><dd>{c.name}</dd><dt>The mistake</dt><dd>{own ? 'None found.' : c.mistake}</dd><dt>The damage</dt><dd>{own ? (r.broken ? 'This password is so common that it was among the first guesses. No hash can save it.' : 'None. The attack failed.') : c.damage}</dd><dt>How ShadowNet prevents it</dt><dd>{c.defence}</dd><dt>Where to find it in the code</dt><dd><code>{c.file}</code>, <code>{c.fn}</code></dd></dl>
      {r.log && <details><summary>Show the full numbers</summary><dl>{Object.entries(r.log).map(([k, v]) => <div key={k}><dt>{k}</dt><dd><Hex v={String(v)} max={420} /></dd></div>)}</dl></details>}</article>}
  </>;
}

/* EXTRA 2: the same attack (Pollard's rho) on growing RSA numbers */
const RATE = Math.log10(2) / 4; // the work doubles with every 4 bits
function Growth() {
  const [dots, setDots] = useState([]), [bits, setBits] = useState(56), [doing, setDoing] = useState(null), job = useRef(0);
  useEffect(() => () => { job.current++; }, []);
  const measure = async (sizes) => { const mine = ++job.current, alive = () => job.current === mine; for (const b of sizes) { setDoing(b); await wait(20); const runs = []; for (let i = 0; i < 5; i++) { const r = await pursue(ATTACKS.rho.solve(ATTACKS.rho.weak('', b)), { limit: 25e3, alive, onTick() {} }); if (!r) return; runs.push(r.ms); if (runs.reduce((x, y) => x + y) > 5000) break; } runs.sort((x, y) => x - y); const ms = Math.max(0.01, runs[runs.length >> 1]); setDots((d) => [...d.filter((x) => x.bits !== b), { bits: b, ms }].sort((x, y) => x.bits - y.bits)); } setDoing(null); };
  const good = dots.filter((d) => d.bits >= 44), base = good.length ? good.reduce((s, d) => s + Math.log10(d.ms) - d.bits * RATE, 0) / good.length : null, X = (b) => 60 + ((b - 32) / 56) * 620, Y = (l) => 290 - ((l + 2) / 7) * 260;
  const guess = (b) => { const l = base + b * RATE, years = l - Math.log10(365.25 * 86400e3); return years > 4 ? <>about 10<sup>{Math.round(years)}</sup> years</> : years > 0 ? `about ${Math.round(10 ** years).toLocaleString()} years` : `about ${howLong(10 ** l)}`; };
  return <div className="cl-grow"><section className="cl-panel"><h2>Every 4 bits double the work</h2><p>This makes new RSA numbers of each size and factors them with Pollard's rho. Watch the time climb.</p>
    <label className="field"><span>Key size: {bits} bits</span><input id="lab-bits" type="range" min="32" max="84" step="4" value={bits} onChange={(e) => setBits(+e.target.value)} /></label>
    <div className="row"><button className="go" disabled={!!doing} onClick={() => measure([bits])}>{doing ? `Breaking ${doing} bits…` : `Break ${bits} bits`}</button><button disabled={!!doing} onClick={() => measure([36, 44, 52, 60, 68, 76])}>Measure six sizes</button>{doing && <button onClick={() => { job.current++; setDoing(null); }}>Stop</button>}</div></section>
    <section className="cl-chart"><svg viewBox="0 0 720 340" role="img" aria-label="Time to break a key, by key size">{[-2, -1, 0, 1, 2, 3, 4, 5].map((l) => <g key={l}><path d={`M60 ${Y(l)}H690`} className="grid" /><text x="52" y={Y(l) + 5} textAnchor="end">{['0.01 ms', '0.1 ms', '1 ms', '10 ms', '0.1 s', '1 s', '10 s', '100 s'][l + 2]}</text></g>)}{[32, 44, 56, 68, 80].map((b) => <text key={b} x={X(b)} y="316" textAnchor="middle">{b} bits</text>)}
      {base != null && <path d={`M${X(36)} ${Y(base + 36 * RATE)}L${X(88)} ${Y(base + 88 * RATE)}`} className="fit" />}{dots.map((d) => <g key={d.bits}><circle cx={X(d.bits)} cy={Y(Math.log10(d.ms))} r="7" /><text x={X(d.bits) - 12} y={Y(Math.log10(d.ms)) - 13} className="val" textAnchor="middle">{howLong(d.ms)}</text></g>)}</svg>{!dots.length && <p className="muted">Break a key to put the first point on the graph.</p>}</section>
    {base != null && <section className="cl-far"><h2>If the line goes on</h2><dl>{[100, 128, 256, 2048].map((b) => <div key={b} className={b === 2048 ? 'ours' : ''}><dt>{b === 2048 ? 'ShadowNet, 2048 bits' : `${b} bits`}</dt><dd>{guess(b)}</dd></div>)}</dl><p className="muted">This is an estimate for this one method on this computer. Faster methods exist for large numbers, but 2048-bit RSA is still far out of reach for them too. The universe is about 10<sup>10</sup> years old.</p></section>}
  </div>;
}

/* EXTRA 2: a person against the clock */
function Puzzle() {
  const [game, setGame] = useState(null), [value, setValue] = useState(''), [note, setNote] = useState(null), [tries, setTries] = useState([]), now = useNow(250), NAMES = ['Warm-up', 'Agent', 'Codebreaker', 'Legend'];
  const start = (level) => { setGame({ ...puzzle(level), from: Date.now() }); setValue(''); setNote(null); setTries([]); };
  const check = (e) => { e.preventDefault(); const v = +value; if (!Number.isInteger(v) || v < 2 || v >= game.n) return setNote({ bad: 'Type a whole number that is smaller than n.' }); if (game.n % v) { setTries([v, ...tries].slice(0, 12)); setValue(''); return setNote({ bad: `${game.n} ÷ ${v} leaves ${game.n % v}. Try another number.` }); }
    const took = Date.now() - game.from, t = performance.now(); let steps = 0; for (let d = 3; game.n % d; d += 2) steps++; finish(ATTACKS.rho.solve({ n: BigInt(game.n), e: 65537n, c: 2n }), 0); const pc = performance.now() - t; latch(); thud(); setGame({ ...game, done: { took, p: v, q: game.n / v, steps, pc } }); setNote(null); };
  if (!game) return <section className="cl-panel cl-puzzle"><h2>Can you break an RSA key by hand?</h2><p>You get the public number n. It is the product of two secret prime numbers. Find one of them, and the key is broken.</p><div className="row">{NAMES.map((x, i) => <button key={x} className={i ? '' : 'go'} onClick={() => start(i)}>{x}</button>)}</div></section>;
  const root = Math.floor(Math.sqrt(game.n));
  return <section className="cl-panel cl-puzzle"><div className="row between"><h2>{NAMES[game.level]}</h2><strong className="cl-clock">{clock((game.done ? game.done.took : now - game.from) + 0)}</strong></div>
    <p className="cl-n">n = {game.n}</p>
    {game.done ? <div role="status"><p className="cl-win">{game.n} = {game.done.p} × {game.done.q}</p><p>You broke it in {howLong(game.done.took)}. The computer needed {game.done.pc < 0.1 ? 'less than 0.1 ms' : howLong(game.done.pc)}. Now imagine an n with 617 digits. That is a ShadowNet key.</p><div className="row">{game.level < game.last && <button className="go" onClick={() => start(game.level + 1)}>Next level</button>}<button onClick={() => start(game.level)}>Same level again</button></div></div>
      : <form className="form" onSubmit={check}><Field label="A secret prime" hint="Try odd numbers one after another"><input id="lab-guess" autoFocus inputMode="numeric" autoComplete="off" maxLength={6} value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} /></Field>{note?.bad && <p className="error" role="alert">{note.bad}</p>}{note?.hint && <p className="note" role="status">{note.hint}</p>}{tries.length > 0 && <p className="muted">Already tried: {tries.join(', ')}</p>}<div className="row"><button className="go">Divide</button><button type="button" onClick={() => setNote({ hint: `One of the two primes is always smaller than √n, so it is below ${root + 1}. ${game.level ? `It is also larger than ${[10, 40, 100, 330][game.level]}.` : 'Skip multiples of 3, 5 and 7.'}` })}>Hint</button><button type="button" onClick={() => setGame(null)}>Give up</button></div></form>}
  </section>;
}
