import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { api, on } from './lib/api.js';
import { clock, useNow } from './lib/ui.jsx';
import { applyMotion, mustAsk, setMotion } from './lib/motion.js';
import { Icon, Portrait, Scene } from './lib/Scene.jsx';
import Vault from './lib/Vault.jsx';
import Inspector from './views/Inspector.jsx';
import Landing from './views/Landing.jsx';
import Login from './views/Login.jsx';
import Transport from './views/Transport.jsx';
import Missions from './views/Missions.jsx';
import Voice from './views/Voice.jsx';
import GodsEye from './views/GodsEye.jsx';
import Forgot from './views/Forgot.jsx';
import Register from './views/Register.jsx';
import Freight from './views/Freight.jsx';
import Situation from './views/Situation.jsx';
import Dispatches from './views/Dispatches.jsx';
import Dossier from './views/Dossier.jsx';
import Keys from './views/Keys.jsx';
import DeadMan from './views/DeadMan.jsx';
import Directives from './views/Directives.jsx';
import ImageDrop from './views/ImageDrop.jsx';
import Lifeline from './views/Lifeline.jsx';
import Flash from './views/Flash.jsx';
import Guide from './views/Guide.jsx';
import Analysis from './views/Analysis.jsx';
import Console from './views/Console.jsx';
import TamperLab from './views/TamperLab.jsx';

const PAGES = { situation: ['Situation', Situation], missions: ['Missions', Missions], eye: ['God’s eye', GodsEye], transport: ['Transport', Transport], dispatches: ['Dispatches', Dispatches], voice: ['Voice messages', Voice], dossier: ['Dossier', Dossier], keys: ['Keys', Keys], deadman: ['Dead-man switch', DeadMan], directives: ['Directives', Directives], imagedrop: ['Image drop', ImageDrop], analysis: ['Analysis lab', Analysis], guide: ['Field guide', Guide] };
// REQUIREMENT 11 (RBAC): operatives do not even see these two pages. The server
// checks the permission again on every request, so hiding is not the protection.
const HANDLER_PAGES = { console: ['Command console', Console], tamper: ['Tamper lab', TamperLab] };

applyMotion();
const posture = (p) => { document.documentElement.dataset.posture = p ?? 'green'; };

export default function App({ demo }) {
  const [screen, setScreen] = useState('landing'), [me, setMe] = useState(null), [notice, setNotice] = useState(''), [alias, setAlias] = useState(''), [doors, setDoors] = useState(false), [wiping, setWiping] = useState(false), [ask, setAsk] = useState(mustAsk), [round, setRound] = useState(0);
  const enter = useCallback(async (fresh) => {
    const m = await api.get('/auth/me');
    setMe(m); setNotice('');
    if (fresh && !m.desk) { try { location.hash = 'situation'; } catch { /* sandboxed frame */ } setDoors(true); setTimeout(() => setDoors(false), 3150); }
  }, []);
  const leave = useCallback((text = '') => { setMe(null); posture('green'); setNotice(text); setScreen('login'); }, []);
  useEffect(() => { if (!demo) enter().catch(() => {}); }, []);
  useEffect(() => on('expired', (why) => leave(why)), [leave]);

  let body;
  if (me?.desk) body = <Freight onLeave={() => leave()} />;
  else if (me) body = <Shell me={me} demo={demo} onLeave={leave} onWipe={setWiping} calm={!doors && !wiping} refresh={() => enter()} />;
  else if (screen === 'login') body = <Login demo={demo} notice={notice} alias={alias} onForgot={(name) => { setAlias(name); setNotice(''); setScreen('forgot'); }} onDone={() => enter(true)} go={setScreen} />;
  else if (screen === 'forgot') body = <Forgot alias={alias} go={setScreen} onDone={(name, text) => { setAlias(name); leave(text); }} />;
  else if (screen === 'register') body = <Register go={setScreen} onAlias={setAlias} />;
  else body = <Landing go={setScreen} demo={demo} />;
  const motion = (v) => { setMotion(v); setAsk(false); setRound(round + 1); };
  return <>
    {ask && !me?.desk && <div className="motionbar" role="status">Your computer asks websites for less motion, so most animations here are off.<button className="yes" onClick={() => motion('full')}>Turn animations on</button><button onClick={() => motion('less')}>Keep them off</button></div>}
    <Fragment key={round}>{body}</Fragment>
    {!me?.desk && screen !== 'landing' && <Inspector />}
    {doors && <Vault onSkip={() => setDoors(false)} />}
    {wiping && <div className="wiping" role="alert"><strong>Wiping</strong></div>}
    {demo && !me?.desk && <demo.Mail signedIn={!!me} />}
  </>;
}

// FEATURE 5: the light in the top bar switches my own threat level. It walks
// green, amber, crimson and then back down again. It never jumps from crimson to green.
const LEVELS = ['green', 'amber', 'crimson'], NAMES = { green: 'Green', amber: 'Amber', crimson: 'Crimson' };
function ThreatLight({ ops, refresh }) {
  const [mine, setMine] = useState(null), [error, setError] = useState(''), dir = useRef(1), timer = useRef(), level = mine ?? ops?.own ?? 'green', at = LEVELS.indexOf(level);
  const step = at === 0 ? 1 : at === 2 ? -1 : dir.current, next = LEVELS[at + step], net = ops && LEVELS.indexOf(ops.global) > at ? ops.global : null;
  useEffect(() => () => clearTimeout(timer.current), []);
  const click = () => {
    dir.current = step; setMine(next); setError('');
    posture(LEVELS[Math.max(at + step, LEVELS.indexOf(ops?.global ?? 'green'))]); // the room changes at once
    clearTimeout(timer.current); // saved after the last click, so passing through crimson quickly alerts nobody
    timer.current = setTimeout(async () => { try { await api.put('/dossier', { threat: next }); } catch (e) { setError(e.message); } await refresh(); setMine(null); }, 700);
  };
  return <span className="threat"><button className={level} data-wait={mine ? '' : undefined} disabled={!ops} onClick={click} title={`Your threat level. Click for ${NAMES[next]}`} aria-label={`Your threat level is ${NAMES[level]}. Click for ${NAMES[next]}.`}>{LEVELS.map((l) => <i key={l} className={`${l} ${l === level ? 'on' : ''}`} />)}<b>{NAMES[level]}</b></button>{net && <small>Network: {NAMES[net]}</small>}{error && <small className="error" role="alert">{error}</small>}</span>;
}

// An urgent directive follows its key holders to every page.
function UrgentStrip({ u, go }) {
  const now = useNow(500), left = u.windowEnds ? u.windowEnds - now : null;
  return <div className="strip grace upper" role="status"><strong>{left > 0 ? `${u.turned} of ${u.k} keys turned, ${clock(left)}` : `Urgent: ${u.title}`}</strong><button onClick={() => go('directives', { open: u.id })}>{left > 0 ? 'Turn your key now' : 'Go to the console'}</button></div>;
}

function Shell({ me, demo, onLeave, refresh, onWipe, calm }) {
  const pages = me.role === 'handler' ? { ...PAGES, ...HANDLER_PAGES } : PAGES;
  const fromHash = () => { const h = location.hash.slice(1); return pages[h] ? h : 'situation'; };
  const [page, setPage] = useState(fromHash), [ops, setOps] = useState(null), [alarm, setAlarm] = useState(null), [target, setTarget] = useState(null), [later, setLater] = useState([]), [ends, setEnds] = useState(Date.now() + 900e3);
  const now = useNow();
  useEffect(() => on('clock', setEnds), []);
  useEffect(() => { const f = () => setPage(fromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); });
  const go = (p, to = null) => { setTarget(to && { ...to, n: Date.now() }); setPage(p); try { location.hash = p; } catch { /* sandboxed frame */ } window.scrollTo(0, 0); };

  const refreshOps = useCallback(async (poll = false) => {
    try {
      const o = await api.get('/ops', { poll });
      setOps((old) => {
        if (me.role === 'handler' && o.unread > (old?.unread ?? 0)) api.get('/console/alerts', { poll: true }).then((a) => { const x = a.find((i) => !i.ack && i.severity === 'critical'); if (x) setAlarm((cur) => (cur?.id === x.id ? cur : x)); }).catch(() => {});
        return o;
      });
      if (!document.querySelector('.threat [data-wait]')) posture(o.posture);
    } catch { /* the expired event handles sign-out */ }
  }, [me.role]);
  useEffect(() => { refreshOps(); const t = setInterval(() => refreshOps(true), 4000); return () => clearInterval(t); }, [refreshOps]);
  useEffect(() => { if (ends < now) onLeave('Your session ended after 15 minutes without activity.'); }, [ends < now]);

  // PANIC WIPE (REQUIREMENT 12): one click cancels every session on every device.
  // The screen is hidden first, before waiting for the server.
  const panic = async () => {
    onWipe(true);
    let text = 'Panic wipe done. Every session on every device was cancelled.';
    try { await api.post('/auth/panic'); } catch (e) { if (e.status !== 401) text = 'This screen was closed, but the server did not answer, so other sessions may still be open. Sign in and try again.'; }
    setTimeout(() => { onLeave(text); onWipe(false); }, 1300);
  };
  const Page = pages[page][1];
  return <div className="app">
    {calm && ops?.flash && !later.includes(ops.flash.id) && <Flash flash={ops.flash} onLater={() => setLater([...later, ops.flash.id])} onOpen={() => { setLater([...later, ops.flash.id]); go(ops.flash.voice ? 'voice' : 'dispatches', { open: ops.flash.id }); }} />}
    {calm && <Lifeline self={ops?.self} page={page} go={go} />}
    {calm && ops?.urgent && page !== 'directives' && <UrgentStrip u={ops.urgent} go={go} />}
    <nav className="nav" aria-label="Main">
      <span className="brand">ShadowNet</span>
      {Object.entries(pages).map(([k, [name]]) => <button key={k} className={k === 'console' ? 'gap' : ''} aria-current={page === k ? 'page' : undefined} onClick={() => go(k)}><Icon name={k} />{name}{k === 'missions' && ops?.job?.here && ops.job.status === 'accepted' ? <b>1</b> : null}{k === 'imagedrop' && ops?.drops ? <b>{ops.drops}</b> : null}{k === 'console' && Math.max(ops?.unread ?? 0, ops?.requests?.count ?? 0) ? <b>{Math.max(ops.unread, ops.requests?.count ?? 0)}</b> : null}{k === 'directives' && ops?.directives ? <b>{ops.directives}</b> : null}{k === 'deadman' && ops?.letters ? <b>{ops.letters}</b> : null}</button>)}
    </nav>
    <div className="stage">
      {page !== 'situation' && page !== 'eye' && <div className="banner"><Scene key={page} kind={page === 'guide' ? 'dispatches' : page} /></div>}
      {alarm && <div className="alarm" role="alert"><strong>{alarm.type}</strong><span>{alarm.detail}</span><button onClick={async () => { await api.post(`/console/alerts/${alarm.id}/ack`).catch(() => {}); setAlarm(null); refreshOps(true); }}>Acknowledge</button></div>}
      {ops?.requests?.id && page !== 'console' && !later.includes(ops.requests.id) && <div className="alarm knock" role="status"><strong>{ops.requests.name} asks for access</strong><span>{ops.requests.count > 1 ? `${ops.requests.count} people are waiting for your approval.` : `A new agent from ${ops.requests.sector} is waiting for your approval.`}</span><span className="row"><button onClick={() => go('console', { tab: 'requests' })}>Review</button><button onClick={() => setLater([...later, ops.requests.id])}>Later</button></span></div>}
      <div className="top">
        <span className="who"><Portrait name={me.codename} size={42} />{me.codename}</span>
        <span className="muted">{me.role === 'handler' ? 'Handler' : 'Field operative'}, {me.sector}</span>
        <ThreatLight ops={ops} refresh={() => refreshOps(true)} />
        <span className="muted" title="Time left before this session ends">Session {clock(ends - now)}</span>
        <button onClick={async () => { await api.post('/auth/logout').catch(() => {}); onLeave(); }}>Sign out</button>
        <button className="panic" onClick={panic}>Panic wipe</button>
      </div>
      <Page key={page + (target?.n ?? '')} target={target} me={me} ops={ops} go={go} demo={demo} refreshMe={refresh} refreshOps={() => refreshOps(true)} />
    </div>
  </div>;
}
