/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 1  ·  REGISTRATION SCREEN                                   ║
   ║  FEATURE 2  ·  asks for a primary AND a duress password. The form calls  ║
   ║  it "second password", because this page is public.                      ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useState } from 'react';
import { SECTORS } from '../../../shared/sectors.js';
import SafeInput, { firstEmpty } from '../lib/SafeInput.jsx';
import Globe from '../lib/Globe.jsx';
import { api } from '../lib/api.js';
import { makeCard, storeCard } from '../lib/keycard.js';
import PasswordInput from '../lib/PasswordInput.jsx';
import { Field, useAction } from '../lib/ui.jsx';

export default function Register({ go, onAlias }) {
  const [f, setF] = useState({ username: '', email: '', contact: '', codename: '', agencyContact: '', handler: 'control', sector: 'Dhaka', password: '', again: '', duress: '', again2: '' }), [card, setCard] = useState(true), [done, setDone] = useState(false), [phase, setPhase] = useState('');
  const { busy, run, message } = useAction();
  const bind = (k) => ({ id: `reg-${k}`, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const safe = (k) => ({ id: `reg-${k}`, value: f[k], onChange: (v) => setF((x) => ({ ...x, [k]: v })) });
  const submit = (e) => { e.preventDefault(); run(async () => {
    if (firstEmpty(f, [['username', 'reg-username'], ['codename', 'reg-codename'], ['email', 'reg-email'], ['handler', 'reg-handler'], ['password', 'reg-password'], ['again', 'reg-again'], ['duress', 'reg-duress'], ['again2', 'reg-again2']])) throw new Error('Fill in the marked box first.');
    if (f.password !== f.again) throw new Error('The two boxes for your password are not the same. Press Show to compare them.');
    if (f.duress !== f.again2) throw new Error('The two boxes for your second password are not the same. Press Show to compare them.');
    const { again, again2, ...sent } = f; // the repeats never leave this browser
    let made = null;
    if (card) { setPhase('Making your keycard…'); await new Promise((r) => setTimeout(r, 50)); made = await makeCard(); }
    setPhase('Making RSA, ElGamal and ECC keys…');
    await api.post('/auth/register', { ...sent, cardPub: made?.pub });
    if (made) storeCard(f.username, made, f.password, f.duress);
    onAlias(f.username.trim()); setDone(true);
  }); };
  return <div className="gate">
    <div className="desk">
      <button className="link" style={{ justifySelf: 'start' }} onClick={() => go('login')}>Back to sign in</button>
      {done ? <><h1>Request received</h1><p>Your identity is encrypted and stored. Your handler has been told. After they approve you, you get an email and can sign in.</p><p>Sign in with the alias <strong>{f.username.trim()}</strong>, not with your codename.</p><div><button className="go" onClick={() => go('login')}>Go to sign in</button></div></> : <>
        <h1>Request access</h1>
        <form className="form" noValidate autoComplete="off" onSubmit={submit}>
          <div className="pair"><SafeInput label="Alias" hint="You sign in with this" required maxLength={24} {...safe('username')} /><SafeInput label="Codename" hint="Others see this" required maxLength={30} {...safe('codename')} /></div>
          <SafeInput label="Email" hint="Access codes are sent here" required inputMode="email" {...safe('email')} />
          <div className="pair"><SafeInput label="Contact" {...safe('contact')} /><SafeInput label="Agency contact" {...safe('agencyContact')} /></div>
          <div className="pair"><SafeInput label="Handler call sign" required maxLength={24} {...safe('handler')} /><Field label="Sector"><select {...bind('sector')}>{Object.keys(SECTORS).map((s) => <option key={s}>{s}</option>)}</select></Field></div>
          <div className="pair"><PasswordInput label="Password" hint="At least 10 characters, letters and numbers" autoComplete="new-password" {...bind('password')} /><PasswordInput label="Repeat password" autoComplete="new-password" error={f.again && f.again !== f.password ? 'Not the same as the password' : ''} {...bind('again')} /></div>
          <div className="pair"><PasswordInput label="Second password" hint="Must be different. Your handler will explain it" autoComplete="new-password" {...bind('duress')} /><PasswordInput label="Repeat second password" autoComplete="new-password" error={f.again2 && f.again2 !== f.duress ? 'Not the same as the second password' : ''} {...bind('again2')} /></div>
          <label className="check"><input id="reg-card" type="checkbox" checked={card} onChange={(e) => setCard(e.target.checked)} /><span>Make a keycard on this device, so I can sign in without email</span></label>
          {message}
          <div><button className="go" disabled={busy}>{busy ? phase : 'Request access'}</button></div>
        </form></>}
    </div>
    <div className="side"><Globe stations={[{ sector: f.sector, at: SECTORS[f.sector] }]} scale={0.62} center={[0.55, 0.5]} start={SECTORS[f.sector][1]} /></div>
  </div>;
}
