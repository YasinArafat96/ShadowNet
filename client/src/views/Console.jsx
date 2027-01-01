/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 7  ·  HANDLER COMMAND CONSOLE                                   ║
   ║  REQUIREMENT 11  ·  administrator-only actions                           ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import Wall from './Wall.jsx';
import { Portrait } from '../lib/Scene.jsx';
import { Hex, Hold, State, Tabs, ago, useAction, useLoad } from '../lib/ui.jsx';

export default function Console({ ops, refreshOps, target }) {
  const [tab, setTab] = useState(target?.tab ?? (ops?.requests?.count ? 'requests' : 'alerts'));
  const View = { requests: Requests, alerts: Alerts, accounts: Accounts, integrity: Integrity, control: Control, dark: Wall, ledger: Ledger }[tab];
  return <div className="page"><header><h1>Command console</h1></header>
    <Tabs label="Console" value={tab} onChange={setTab} items={[['requests', 'Requests', ops?.requests?.count], ['alerts', 'Alerts', ops?.unread], ['accounts', 'Accounts'], ['integrity', 'Integrity audit'], ['control', 'Posture and keys'], ['dark', 'Heartbeats'], ['ledger', 'Black box']]} />
    <View ops={ops} refreshOps={refreshOps} /></div>;
}
function Alerts({ refreshOps }) {
  const load = useLoad('/console/alerts', 4000), act = useAction();
  const ack = (id) => act.run(async () => { await api.post(`/console/alerts/${id}/ack`); await load.reload(); refreshOps(); });
  return <State load={load}>{(a) => a.length ? <><div className="row between"><p>{a.filter((x) => !x.ack).length} not acknowledged</p><button disabled={act.busy} onClick={() => ack('all')}>Acknowledge all</button></div>{act.message}<ul className="chain">{a.map((x) => <li key={x.id} style={{ gridTemplateColumns: 'minmax(0,1fr) auto', opacity: x.ack ? 0.6 : 1 }}><div><h3 className={x.severity === 'critical' ? 'crit' : ''}>{x.type}</h3><p>{x.detail}</p><small>{ago(x.at)}</small></div>{!x.ack && <button onClick={() => ack(x.id)}>Acknowledge</button>}</li>)}</ul></> : <p className="muted">Nothing to report.</p>}</State>;
}
// People who registered and wait for a yes or a no.
function Requests({ refreshOps }) {
  const load = useLoad('/console/accounts', 4000), act = useAction();
  const decide = (u, action) => act.run(async () => { await api.post(`/console/accounts/${u.id}/${action}`); await load.reload(); refreshOps(); }, action === 'approve' ? `${u.codename} can sign in now. They also get an email.` : `${u.codename} was declined and their data was destroyed.`);
  return <>{act.message}<State load={load}>{(all) => { const wait = all.filter((u) => u.status === 'pending' && !u.tampered); return wait.length ? <div className="requests">{wait.map((u) => <article key={u.id}><header><Portrait name={u.codename} size={92} /><div><h2>{u.codename}</h2><p>asks to join from {u.sector}, {ago(u.createdAt)}</p></div></header>
    <dl className="meta"><dt>Alias</dt><dd>{u.username}</dd><dt>Email</dt><dd>{u.email}</dd><dt>Contact</dt><dd>{u.contact || 'Not given'}</dd><dt>Agency contact</dt><dd>{u.agencyContact || 'Not given'}</dd><dt>Handler</dt><dd>{u.handlerBinding}</dd></dl>
    <div className="row"><button className="go" disabled={act.busy} onClick={() => decide(u, 'approve')}>Approve</button><Hold disabled={act.busy} ms={1200} onDone={() => decide(u, 'burn')}>Hold to decline</Hold></div></article>)}</div> : <p className="muted">Nobody is waiting for approval.</p>; }}</State></>;
}
function Accounts() {
  const load = useLoad('/console/accounts'), act = useAction();
  const go = (id, action) => act.run(async () => { await api.post(`/console/accounts/${id}/${action}`); await load.reload(); });
  return <>{act.message}<State load={load}>{(list) => <div className="scroll"><table className="stack"><thead><tr><th>Codename</th><th>Alias</th><th>Sector</th><th>Threat</th><th>Status</th><th>Actions</th></tr></thead><tbody>{list.map((u) => <tr key={u.id} className={u.tampered ? 'hurt' : ''}>
    <td><span className="who"><Portrait name={u.codename ?? u.id} size={42} />{u.tampered ? `Record ${u.id.slice(0, 8)}` : u.codename ?? u.sealed}</span></td><td>{u.tampered ? 'Failed integrity check' : u.username}</td><td>{u.sector}</td><td>{u.threat && <span className={`lamp ${u.threat}`}>{u.threat[0].toUpperCase() + u.threat.slice(1)}</span>}</td><td>{u.role === 'handler' ? 'Handler' : { pending: 'Waiting for approval', active: 'Active', suspended: 'Suspended', burned: 'Burned' }[u.status]}</td>
    <td>{u.role !== 'handler' && !u.tampered && <div className="row">{u.status === 'pending' && <button className="go" disabled={act.busy} onClick={() => go(u.id, 'approve')}>Approve</button>}{u.status === 'active' && <button disabled={act.busy} onClick={() => go(u.id, 'suspend')}>Suspend</button>}{u.status === 'suspended' && <button disabled={act.busy} onClick={() => go(u.id, 'restore')}>Restore</button>}{u.status !== 'burned' && <Hold disabled={act.busy} ms={1500} onDone={() => go(u.id, 'burn')}>Hold to burn</Hold>}</div>}</td></tr>)}</tbody></table></div>}</State>
    <p className="muted">Suspend signs the person out and locks their keys. Burn destroys their private keys, so nothing they stored can ever be read again.</p></>;
}
function Integrity() {
  const act = useAction(), [r, setR] = useState(null);
  return <><p>Recomputes the HMAC-SHA256 tag of every row in every collection, then checks each link of the black box ledger.</p><div><button className="go" disabled={act.busy} onClick={() => act.run(async () => setR(await api.post('/console/scan')))}>{act.busy ? 'Scanning…' : 'Run full database audit'}</button></div>{act.message}
    {r && <><div className="nums"><div><div className="big">{r.total}</div><small>rows checked in {r.ms} ms</small></div><div><div className={`big ${r.bad.length ? 'crit' : ''}`}>{r.bad.length}</div><small>tampered</small></div><div><div className={`big ${r.chain.ok ? '' : 'crit'}`}>{r.chain.ok ? 'Intact' : 'Broken'}</div><small>{r.chain.ok ? `ledger chain, ${r.chain.length} links` : `ledger chain, at entry ${r.chain.brokenAt}`}</small></div></div>
      <div className="scroll"><table><thead><tr><th>Collection</th><th>Rows</th><th>Tampered</th><th>Result</th></tr></thead><tbody>{r.collections.map((c) => <tr key={c.name} className={c.broken ? 'hurt' : ''}><td>{c.name}</td><td>{c.rows}</td><td>{c.broken}</td><td>{c.broken ? r.bad.filter((b) => b.collection === c.name).map((b) => b.id.slice(0, 8)).join(', ') : 'Verified'}</td></tr>)}</tbody></table></div></>}</>;
}
function Control({ ops, refreshOps }) {
  const act = useAction(), [job, setJob] = useState(null);
  useEffect(() => { if (!job || job.done) return; const t = setTimeout(async () => setJob(await api.get('/console/rotate', { poll: true }).catch(() => job)), 500); return () => clearTimeout(t); }, [job]);
  return <><h2>Global threat posture</h2><p className="muted">Changes the lighting for everyone. At Crimson, only essential dispatches stay visible.</p>
    <div className="levels">{[['green', 'Green', '#7fd6b4'], ['amber', 'Amber', '#f4b63f'], ['crimson', 'Crimson', '#ff6a5e']].map(([k, t, c]) => <label key={k} style={{ '--c': c }}><input id={`post-${k}`} type="radio" name="post" checked={ops?.global === k} disabled={act.busy} onChange={() => act.run(async () => { await api.post('/console/posture', { posture: k }); refreshOps(); })} />{t}</label>)}</div>{act.message}
    <div className="section"><h2>Mandatory key rotation</h2><p className="muted">New RSA, ElGamal and ECC keys for every active account. All records are encrypted again, then the old private keys are destroyed.</p>
      {job && <div><div className="bar" role="progressbar" aria-valuenow={job.finished} aria-valuemax={job.total} aria-label="Rotation"><i style={{ width: `${(job.finished / job.total) * 100}%` }} /></div><p style={{ marginTop: 10 }}>{job.done ? 'Finished. ' : ''}{job.finished} of {job.total} accounts, {job.records} records re-encrypted{job.skipped ? `, ${job.skipped} tampered records skipped` : ''}{job.errors ? `, ${job.errors} accounts failed` : ''}</p></div>}
      <div><Hold ms={1500} disabled={act.busy || (job && !job.done)} onDone={() => act.run(async () => setJob(await api.post('/console/rotate')))}>Hold to rotate every key</Hold></div></div></>;
}
function Ledger() {
  const load = useLoad('/console/ledger');
  return <><p className="muted">Each entry contains the hash of the entry before it. Remove or change one, and every later link breaks.</p><State load={load}>{(l) => <ol className="chain">{l.map((e) => <li key={e.seq}><span className="no" style={{ color: 'var(--soft)' }}>{e.seq}</span><div><strong className={e.severity === 'critical' ? 'crit' : ''}>{e.type}</strong><p>{e.detail}</p><small>{new Date(e.at).toLocaleString()}</small><br /><Hex v={`${e.prev.slice(0, 16)} → ${e.hash.slice(0, 16)}`} /></div></li>)}</ol>}</State></>;
}
