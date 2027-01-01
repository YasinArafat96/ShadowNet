// A password box with a Show button, so a typing mistake, or a password that the
// browser filled in by itself, can be seen before it is sent.
import { useState } from 'react';

export default function PasswordInput({ id, label, hint, error, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false), [caps, setCaps] = useState(false);
  const note = error || (caps ? 'Caps Lock is on' : hint);
  return <div className="field"><label htmlFor={id}>{label}</label>
    <div className="pwbox"><input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={value} onChange={onChange} onKeyUp={(e) => setCaps(!!e.getModifierState?.('CapsLock'))} aria-invalid={!!error} aria-describedby={note ? `${id}-h` : undefined} />
      <button type="button" aria-pressed={show} aria-controls={id} aria-label={`${show ? 'Hide' : 'Show'} ${label.toLowerCase()}`} onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div>
    {note && <small id={`${id}-h`} className={error || caps ? 'warn' : undefined}>{note}</small>}</div>;
}
