/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 8  ·  TAMPER-SIMULATION SANDBOX  ·  screen                      ║
   ║  EXTRA 7  ·  session hijack simulator                                    ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useState } from 'react';
import { api } from '../lib/api.js';
import { Hex, State, useAction, useLoad } from '../lib/ui.jsx';

const Diff = ({ a, b }) => <code className="hex diff">{Array.from(b, (c, i) => (c === a[i] ? c : <mark key={i}>{c}</mark>))}</code>;

export default function TamperLab({ go, refreshOps }) {
  const load = useLoad('/lab/rows'), act = useAction(), jack = useAction(), [pick, setPick] = useState(null), [r, setR] = useState(null), [h, setH] = useState(null);
  const hit = (kind) => act.run(async () => { setR({ kind, ...(await api.post('/lab/attack', { model: pick.model, id: pick.id, kind })) }); await load.reload(); });
  const restore = () => act.run(async () => { await api.post('/lab/restore'); setR(null); await load.reload(); refreshOps(); }, 'Original records are back.');
  return <div className="page"><header><h1>Tamper lab</h1><p className="muted">Play the attacker who stole the database password. These buttons write to MongoDB directly and skip every protection in ShadowNet.</p></header>
    <div className="split">
      <State load={load}>{(rows) => <ul className="mails">{rows.map((x) => <li key={x.id}><button className={x.ok ? '' : 'hurt'} aria-current={pick?.id === x.id || undefined} onClick={() => { setPick(x); setR(null); }}><strong>{x.model === 'User' ? 'Account' : 'Dispatch'} {x.id.slice(0, 8)}</strong><small>{x.ok ? 'Tag matches' : 'Tag does not match'}</small></button></li>)}</ul>}</State>
      <div className="form">
        {!pick ? <div className="blank"><p>Choose a record to attack.</p></div> : <>
          <h2>{pick.model === 'User' ? 'Account' : 'Dispatch'} {pick.id.slice(0, 8)}</h2>
          <div><small>Ciphertext in the database</small><br /><Hex v={pick.hex} /></div>
          <div className="row"><button className="go" disabled={act.busy} onClick={() => hit('bit')}>Flip one bit</button><button disabled={act.busy} onClick={() => hit('swap')}>Swap with another record</button>{pick.model === 'User' && <button disabled={act.busy} onClick={() => hit('role')}>Make it a handler</button>}</div></>}
        {act.message}
        {r && <div className="section"><h3>{{ bit: 'One bit was flipped', swap: "Another record's data and tag were copied here", role: 'The role was changed to handler' }[r.kind]}</h3>
          {r.kind === 'role' ? <p>Role: {r.before}, now {r.after}</p> : <div><small>Ciphertext after the attack</small><br /><Diff a={r.before} b={r.after} /></div>}
          <div><small>Tag stored in the row</small><br /><Hex v={r.storedTag} /></div><div><small>Tag ShadowNet calculates now</small><br /><Diff a={r.storedTag} b={r.newTag} /></div>
          <p>The tags differ, so the record is locked as soon as anyone asks for it.</p>
          <div className="row"><button className="go" onClick={() => go(pick.model === 'User' ? 'console' : 'dispatches')}>{pick.model === 'User' ? 'Open the console' : 'Reload the dispatch feed'}</button></div></div>}
        <div><button disabled={act.busy} onClick={restore}>Restore original records</button></div>
      </div>
    </div>
    <div className="section"><h2>Session hijack</h2><p className="muted">Makes a real session token, then tries to steal, edit and replay it through the same check that guards every request.</p><div><button disabled={jack.busy} onClick={() => jack.run(async () => { setH(await api.post('/lab/hijack')); refreshOps(); })}>{jack.busy ? 'Attacking…' : 'Try to hijack a session'}</button></div>{jack.message}
      {h && <table><thead><tr><th>Attempt</th><th>Answer from the server</th></tr></thead><tbody>{h.map((x, i) => <tr key={i}><td>{x.name}</td><td className={i === 0 ? 'ok' : x.blocked ? 'ok' : 'no'}>{i === 0 ? x.result : x.blocked ? `Blocked. ${x.result}` : x.result}</td></tr>)}</tbody></table>}</div></div>;
}
