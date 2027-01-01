/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 1 + 4  ·  LOGIN SCREEN WITH TWO-STEP AUTHENTICATION         ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useState } from 'react';
import Dial from '../lib/Dial.jsx';
import { Portrait, Scene } from '../lib/Scene.jsx';
import { api } from '../lib/api.js';
import { answerChallenge, cardOpens, hasCard } from '../lib/keycard.js';
import PasswordInput from '../lib/PasswordInput.jsx';
import { Field, useAction } from '../lib/ui.jsx';


export default function Login({ demo, notice, alias = '', onForgot, onDone, go }) {
  const [form, setForm] = useState({ username: alias, password: '' }), [step, setStep] = useState(null), [code, setCode] = useState(''), [typing, setTyping] = useState(false);
  const { busy, run, message, setError } = useAction();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const factor1 = (e) => { e?.preventDefault(); run(async () => {
    const r = await api.post('/auth/login', form);
    const had = r.methods.includes('keycard') && hasCard(form.username), card = had && cardOpens(form.username, form.password);
    setStep({ ...r, card, stale: had && !card, mode: card ? 'choose' : 'otp' });
    if (!card) await api.post('/auth/2fa/begin', { challenge: r.challenge, method: 'otp' });
  }); };
  const email = () => run(async () => { await api.post('/auth/2fa/begin', { challenge: step.challenge, method: 'otp' }); setCode(''); setStep({ ...step, mode: 'otp' }); }, 'Code sent.');
  const card = () => run(async () => {
    const { cipher } = await api.post('/auth/2fa/begin', { challenge: step.challenge, method: 'keycard' });
    await api.post('/auth/2fa/verify', { challenge: step.challenge, answer: answerChallenge(form.username, form.password, cipher) });
    await onDone();
  });
  const factor2 = async (full) => { const ok = await run(async () => { await api.post('/auth/2fa/verify', { challenge: step.challenge, code: full }); await onDone(); }); if (!ok) setCode(''); };
  // The sixth digit from the dial signs in by itself.
  const addDigit = (d) => { if (busy || code.length >= 6) return; const full = code + d; setError(''); setCode(full); if (full.length === 6) factor2(full); };

  const dial = step?.mode === 'otp' && !typing;
  useEffect(() => { if (dial) window.scrollTo(0, 0); }, [dial]);
  return <div className="gate">
    <div className="desk">
      <button className="link" style={{ justifySelf: 'start' }} onClick={() => (step ? (setStep(null), setError('')) : go('landing'))}>{step ? 'Use a different account' : 'ShadowNet home'}</button>
      {notice && !step && <p className="note" role="status">{notice}</p>}
      {!step && <>
        <h1>Identify yourself</h1>
        <form className="form" onSubmit={factor1}>
          <Field label="Alias or email" hint="Your alias, not your codename"><input id="login-alias" autoFocus autoComplete="username" autoCapitalize="none" value={form.username} onChange={set('username')} required /></Field>
          <PasswordInput id="login-password" label="Password" autoComplete="current-password" value={form.password} onChange={set('password')} />
          {message}
          <div className="row"><button className="go" disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button><button type="button" onClick={() => go('register')}>Request access</button></div>
          <div><button type="button" className="link" onClick={() => onForgot(form.username.trim())}>Forgot password?</button></div>
        </form>
        {demo && <div className="section"><p>Showcase accounts. Choose one to fill in the form.</p><div className="ways">{demo.accounts.map((a) => <button key={a.label} onClick={() => setForm({ username: a.username, password: a.password })}><Portrait name={a.username === 'raven' ? 'Raven' : 'Control'} size={52} /><span><strong>{a.label}</strong><small>{a.hint}</small></span></button>)}</div></div>}
      </>}
      {step?.mode === 'choose' && <>
        <h1>Prove it is you</h1>
        <p>Your password is correct. Choose a second proof.</p>
        <div className="ways">
          <button onClick={card} disabled={busy}><span><strong>Use the keycard on this device</strong><small>Decrypts a random number with your private RSA key</small></span></button>
          <button onClick={email} disabled={busy}><span><strong>Email me a code</strong><small>Sent to {step.email}</small></span></button>
        </div>
        {message}
      </>}
      {step?.mode === 'otp' && <>
        <h1>Enter your access code</h1>
        <p>We sent 6 digits to {step.email}. The code works once and expires in 5 minutes.{step.stale && ' The keycard on this device still has your old password, so it was skipped.'}</p>
        {!typing && <div className="form dialform">
          <p>Turn the wheel until the digit is under the gold arrow, then press the middle to lock it in. You can also tap a digit.</p>
          <div className="slots" role="status" aria-label={`${code.length} of 6 digits entered`}>{Array.from({ length: 6 }, (_, i) => <span key={i} className={i === code.length ? 'next' : code[i] ? 'full' : ''}>{code[i] ?? ''}</span>)}</div>
          {busy ? <p className="note" role="status">Checking…</p> : message}
          <div className="row"><button disabled={busy || !code} onClick={() => setCode(code.slice(0, -1))}>Undo last digit</button><button disabled={busy} onClick={email}>Send a new code</button></div>
          <div><button className="link" onClick={() => setTyping(true)}>Type the code instead</button></div>
        </div>}
        {typing && <form className="form code" onSubmit={(e) => { e.preventDefault(); factor2(code); }}>
          <Field label="Access code"><input id="login-otp" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></Field>
          {message}
          <div className="row"><button className="go" disabled={busy || code.length < 6}>{busy ? 'Checking…' : 'Sign in'}</button><button type="button" disabled={busy} onClick={email}>Send a new code</button></div>
          <div><button type="button" className="link" onClick={() => setTyping(false)}>Use the wheel</button></div>
        </form>}
      </>}
    </div>
    <div className={`side ${dial ? 'with-dial' : ''}`}>{dial ? <Dial busy={busy} onDigit={addDigit} onBack={() => setCode(code.slice(0, -1))} /> : <Scene key={step ? 'keys' : 'print'} kind={step ? 'keys' : 'dossier'} />}</div>
  </div>;
}
