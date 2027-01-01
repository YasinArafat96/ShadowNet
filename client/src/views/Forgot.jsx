/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 17  ·  FORGOT PASSWORD SCREEN                                     ║
   ║  It never says if an account exists, because this page is public.        ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useState } from 'react';
import PasswordInput from '../lib/PasswordInput.jsx';
import { Scene } from '../lib/Scene.jsx';
import { api } from '../lib/api.js';
import { Field, useAction, useNow } from '../lib/ui.jsx';

export default function Forgot({ alias, onDone, go }) {
  const [who, setWho] = useState(alias), [ticket, setTicket] = useState(null), [again, setAgain] = useState(0), [f, setF] = useState({ code: '', password: '', repeat: '' });
  const { busy, run, message, setError } = useAction(), now = useNow(500), wait = Math.max(0, Math.ceil((again - now) / 1000));
  const bind = (k) => ({ id: `reset-${k}`, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  useEffect(() => { window.scrollTo(0, 0); }, [ticket]);
  const ask = (e) => { e?.preventDefault(); run(async () => {
    const r = await api.post('/auth/reset/begin', { username: who.trim() });
    setTicket(r.challenge); setAgain(Date.now() + 60e3); setF((x) => ({ ...x, code: '' }));
  }); };
  const save = (e) => { e.preventDefault(); run(async () => {
    if (f.password !== f.repeat) throw new Error('The two password boxes are not the same. Press Show to compare them.');
    await api.post('/auth/reset/finish', { challenge: ticket, code: f.code, password: f.password });
    onDone(who.trim(), 'Your new password is saved. Sign in with it and we email you a code.');
  }); };
  return <div className="gate">
    <div className="desk">
      <button className="link" style={{ justifySelf: 'start' }} onClick={() => (ticket ? (setTicket(null), setError('')) : go('login'))}>{ticket ? 'Use a different account' : 'Back to sign in'}</button>
      {!ticket ? <>
        <h1>Forgot password</h1><p>Enter your alias or email. We send a 6-digit code to the email of that account.</p>
        <form className="form" onSubmit={ask}>
          <Field label="Alias or email"><input id="reset-who" autoFocus required autoComplete="username" autoCapitalize="none" maxLength={120} value={who} onChange={(e) => setWho(e.target.value)} /></Field>
          {message}<div><button className="go" disabled={busy || wait > 0}>{busy ? 'Sending…' : wait ? `Wait ${wait} s` : 'Send the code'}</button></div>
        </form>
      </> : <>
        <h1>Choose a new password</h1><p>If that account exists, a code is on its way to its email. It works once and expires in 5 minutes. Check your spam folder too.</p>
        <form className="form" onSubmit={save}>
          <Field label="Code from the email"><input autoFocus required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" title="6 digits" maxLength={6} {...bind('code')} onChange={(e) => setF({ ...f, code: e.target.value.replace(/\D/g, '') })} /></Field>
          <PasswordInput label="New password" hint="At least 10 characters, letters and numbers" autoComplete="new-password" {...bind('password')} />
          <PasswordInput label="Repeat new password" autoComplete="new-password" error={f.repeat && f.repeat !== f.password ? 'Not the same as the new password' : ''} {...bind('repeat')} />
          {message}<div className="row"><button className="go" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button><button type="button" disabled={busy || wait > 0} onClick={() => ask()}>{wait ? `Send again in ${wait} s` : 'Send a new code'}</button></div>
        </form></>}
    </div>
    <div className="side"><Scene kind="keys" /></div>
  </div>;
}
