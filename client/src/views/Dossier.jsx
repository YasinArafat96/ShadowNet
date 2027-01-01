/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 6  ·  VIEW AND UPDATE PROFILE                               ║
   ║  FEATURE 5  ·  field dossier and threat level                            ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { rewrap } from '../lib/keycard.js';
import SafeInput from '../lib/SafeInput.jsx';
import { Portrait } from '../lib/Scene.jsx';
import { sha256Hex } from '../../../shared/crypto/index.js';
import { Field, State, useAction, useLoad } from '../lib/ui.jsx';

export default function Dossier(p) {
  const load = useLoad('/dossier');
  return <div className="page"><header><h1>Your dossier</h1><p className="muted">Each field is stored as its own RSA-2048 ciphertext. Only you can open this page.</p></header><State load={load}>{(d) => <><IdCard d={d} /><Form d={d} {...p} /><Password name={d.username} /></>}</State></div>;
}
// The bars are the SHA-256 hash of the alias, so every card is different.
function IdCard({ d }) {
  let x = 0; const bars = Array.from(sha256Hex(d.username).slice(0, 44), (c, i) => { const w = 1 + (parseInt(c, 16) % 4), at = x; x += w; return i % 2 ? null : <rect key={i} x={at} width={w} height="10" />; });
  return <div className="idcard"><Portrait name={d.codename} size={152} /><div><h2>{d.codename}</h2><p>{d.sector} station</p><p className="muted">Reports to {d.handlerBinding}</p><svg className="code128" viewBox={`0 0 ${x} 10`} preserveAspectRatio="none" width="100%" fill="currentColor" aria-hidden="true">{bars}</svg></div></div>;
}
function Form({ d, ops, go, refreshMe, refreshOps }) {
  const [f, setF] = useState(d), { busy, run, message } = useAction();
  useEffect(() => setF(d), [d]);
  useEffect(() => { if (ops?.own) setF((x) => ({ ...x, threat: ops.own })); }, [ops?.own]); // the light in the top bar was used
  const bind = (k) => ({ id: `dos-${k}`, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const safe = (k) => ({ id: `dos-${k}`, value: f[k] ?? '', onChange: (v) => setF((x) => ({ ...x, [k]: v })) });
  const save = (e) => { e.preventDefault(); run(async () => { await api.put('/dossier', f); refreshOps(); refreshMe(); }, 'Encrypted and saved.'); };
  return <form className="form" onSubmit={save}>
    <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 10 }}><legend style={{ padding: 0, marginBottom: 8, fontWeight: 500 }}>Threat level</legend>
      <div className="levels">{[['green', 'Green', '#7fd6b4'], ['amber', 'Amber', '#f4b63f'], ['crimson', 'Crimson', '#ff6a5e']].map(([k, t, c]) => <label key={k} style={{ '--c': c }}><input id={`dos-threat-${k}`} type="radio" name="threat" checked={f.threat === k} onChange={() => setF({ ...f, threat: k })} />{t}</label>)}</div>
      <small>Crimson alerts your handler and hides non-essential dispatches, both the ones you see and the ones you wrote.</small></fieldset>
    <div className="pair"><SafeInput label="Safehouse" maxLength={200} {...safe('safehouse')} /><SafeInput label="Emergency drop frequency" maxLength={60} {...safe('frequency')} /></div>
    <div className="pair"><Field label="Extraction"><select {...bind('extraction')}><option value="ready">Ready</option><option value="standby">Standby</option><option value="compromised">Compromised</option></select></Field><div className="field"><span>Station</span><div className="row"><strong className="stat6">{d.sector}</strong><button type="button" onClick={() => go('transport')}>Travel</button></div><small>It changes only when you land in another city</small></div></div>
    <Field label="Field notes"><textarea {...bind('notes')} /></Field>
    <div className="pair"><SafeInput label="Codename" maxLength={30} {...safe('codename')} /><SafeInput label="Email" inputMode="email" {...safe('email')} /></div>
    <div className="pair"><SafeInput label="Contact" {...safe('contact')} /><SafeInput label="Agency contact" {...safe('agencyContact')} /></div>
    {message}<div><button className="go" disabled={busy}>{busy ? 'Encrypting…' : 'Save dossier'}</button></div>
  </form>;
}
function Password({ name }) {
  const empty = { which: 'real', current: '', next: '' }, [f, setF] = useState(empty), { busy, run, message } = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return <form className="section" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.put('/dossier/password', f); rewrap(name, f.current, f.next, f.which); setF(empty); }, 'Password changed.'); }}>
    <h2>Change a password</h2>
    <div className="pair"><Field label="Which one"><select id="pw-which" value={f.which} onChange={set('which')}><option value="real">Real password</option><option value="duress">Duress password</option></select></Field><Field label="Current real password"><input id="pw-current" required type="password" autoComplete="current-password" value={f.current} onChange={set('current')} /></Field><Field label="New password"><input id="pw-next" required type="password" autoComplete="new-password" value={f.next} onChange={set('next')} /></Field></div>
    {message}<div><button disabled={busy}>{busy ? 'Hashing…' : 'Change password'}</button></div>
  </form>;
}
