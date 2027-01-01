// The field guide: what ShadowNet can do. It is shown only after a full sign-in
// with the real password. A duress session never reaches this page (FEATURE 2).
import { useEffect, useMemo, useState } from 'react';
import { THEMES, elgamalDecrypt, elgamalEncrypt, elgamalGenerate, fromCoverText, toCoverText } from '../../../shared/crypto/index.js';
import { Scene } from '../lib/Scene.jsx';
import { Field, Hex } from '../lib/ui.jsx';

const FACTS = [
  ['burn', 'It can burn', 'Set one read or a timer. When it runs out, the ciphertext is erased and only a signed receipt remains.', 'dispatches', 'Open dispatches'],
  ['decoy', 'It can lie for you', 'Your second password is the duress password. If someone forces you to sign in, use it. They see a dull freight company website, and your handler is warned quietly.', 'dossier', 'Change your duress password'],
  ['deadman', 'It notices silence', 'Miss a check-in and your sealed letters are released to the people you chose. A second PIN warns your handler if someone forces you to check in.', 'deadman', 'Open the dead-man switch'],
  ['missions', 'It gives you a mission', 'Choose one of the offers from all over the world. The briefing is told only when you have landed in that city.', 'missions', 'Open missions'],
  ['voice', 'It speaks for you', 'Write a message, choose a mask, and the listener hears a stranger. When it is over, the player cracks.', 'voice', 'Open voice messages'],
  ['transport', 'It moves you', 'Order a ticket under a cover name and fly to another city. Your station changes when you land, and the ticket is encrypted.', 'transport', 'Open transport'],
  ['tamper', 'It catches tampering', 'Change a single bit in the database and the record locks itself and raises an alarm.', 'tamper', 'Open the tamper lab'],
  ['directives', 'It needs agreement', 'The gravest orders open only when enough key holders turn their keys. You can also ask three agents to decide something with you.', 'directives', 'Open directives'],
  ['dispatches', 'It hides in plain sight', 'Ciphertext can become harmless sentences, or disappear inside a picture that you leave for an agent in any city.', 'imagedrop', 'Open image drop'],
];
export default function Guide({ me, go }) {
  return <div className="page"><header><h1>Field guide</h1><p className="muted">What this system can do for you. Never describe it to anyone outside the network.</p></header>
    <section className="facts">{FACTS.map(([k, h, p, page, label]) => <article key={h}><Scene kind={k} /><h3>{h}</h3><p>{p}</p>{(page !== 'tamper' || me.role === 'handler') && <div><button onClick={() => go(page)}>{label}</button></div>}</article>)}</section>
    <TryIt /></div>;
}

function TryIt() {
  const [text, setText] = useState('Meet me at pier nine.'), [theme, setTheme] = useState('cargo'), [key, setKey] = useState(null), [settled, setSettled] = useState(text);
  useEffect(() => { const t = setTimeout(() => setKey(elgamalGenerate()), 300); return () => clearTimeout(t); }, []);
  useEffect(() => { const t = setTimeout(() => setSettled(text), 250); return () => clearTimeout(t); }, [text]);
  const blocks = useMemo(() => key && elgamalEncrypt(settled, key.pub), [key, settled]);
  const cover = useMemo(() => blocks && toCoverText(blocks, theme), [blocks, theme]);
  const back = useMemo(() => cover && elgamalDecrypt(fromCoverText(cover, theme), key.priv), [cover]);
  return <section className="try">
    <h2>Type a secret. Watch it become small talk.</h2>
    <div className="cols">
      <div className="form">
        <Field label="Your secret"><textarea id="try-secret" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} /></Field>
        <Field label="Hide it as"><select id="try-theme" value={theme} onChange={(e) => setTheme(e.target.value)}>{Object.entries(THEMES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select></Field>
        {blocks && <div><small>ElGamal ciphertext, new on every keystroke</small><br /><Hex v={blocks[0].b} max={120} /></div>}
      </div>
      <div>
        <div className="out" tabIndex={0} aria-label="Cover text">{cover ? cover.slice(0, 24).join(' ') : 'Making a 2048-bit key…'}</div>
        {back !== null && <p style={{ marginTop: 16 }}>Read back from the {cover.length} sentences: <strong>{back}</strong></p>}
      </div>
    </div>
  </section>;
}
