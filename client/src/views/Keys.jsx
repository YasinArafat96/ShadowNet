/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 5  ·  KEY MANAGEMENT MODULE  ·  screen                      ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useState } from 'react';
import { api } from '../lib/api.js';
import { Copy, Field, Hex, State, useAction, useLoad } from '../lib/ui.jsx';

const JOB = { RSA: ['RSA-2048', 'Protects your identity and dossier'], ELGAMAL: ['ElGamal-2048', 'Protects your dispatches and sealed letter'], ECC: ['ECC secp256k1', 'Signs what you write'] };

export default function Keys() {
  const load = useLoad('/keys'), rot = useAction(), exp = useAction(), [pass, setPass] = useState(''), [bundle, setBundle] = useState('');
  const rotate = () => rot.run(async () => { const r = await api.post('/keys/rotate'); await load.reload(); setResult(r); });
  const [result, setResult] = useState(null);
  return <div className="page">
    <header className="row between"><h1>Your keys</h1><button className="go" disabled={rot.busy} onClick={rotate}>{rot.busy ? 'Finding new primes…' : 'Rotate all keys'}</button></header>
    {rot.message}{result && <p className="note" role="status">New keys are active. {result.records} records were encrypted again and the old private keys were {result.skipped ? 'kept, because a tampered record still needs them' : 'destroyed'}.</p>}
    <State load={load}>{(keys) => <>
      <div className="keys">{keys.filter((k) => k.status === 'active').map((k) => <article key={k.id}><h3>{JOB[k.kind][0]}</h3><p>{JOB[k.kind][1]}</p><small>Version {k.version}, made {new Date(k.createdAt).toLocaleString()}</small><small>Fingerprint</small><Hex v={k.fingerprint} /></article>)}</div>
      {keys.some((k) => k.status !== 'active') && <div className="section"><h2>Retired keys</h2><div className="keys">{keys.filter((k) => k.status !== 'active').map((k) => <article key={k.id} className="old"><h3>{JOB[k.kind][0]}</h3><small>Version {k.version}, {k.status} {k.retiredAt && new Date(k.retiredAt).toLocaleString()}</small><small>{k.destroyed ? 'Private key destroyed' : 'Private key kept'}</small></article>)}</div></div>}
    </>}</State>
    <form className="section" onSubmit={(e) => { e.preventDefault(); exp.run(async () => { setBundle(JSON.stringify(await api.post('/keys/export', { passphrase: pass }))); setPass(''); }); }}>
      <h2>Take a copy of your private keys</h2><p className="muted">The copy is locked with a passphrase. The passphrase becomes an ElGamal private key, so no symmetric cipher is used.</p>
      <div className="pair"><Field label="Passphrase" hint="At least 10 characters, letters and numbers"><input id="key-pass" type="password" required autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} /></Field></div>
      {exp.message}<div><button disabled={exp.busy}>{exp.busy ? 'Wrapping…' : 'Make locked copy'}</button></div>
      {bundle && <><textarea id="key-bundle" readOnly className="hex" value={bundle} aria-label="Locked key bundle" /><div><Copy text={bundle}>Copy bundle</Copy></div></>}
    </form>
  </div>;
}
