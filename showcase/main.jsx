// SHOWCASE ONLY: connects the real React app to the server worker.
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import App from '../client/src/App.jsx';
import { setTransport } from '../client/src/lib/api.js';
import { install } from '../client/src/lib/keycard.js';

const code = document.getElementById('server-code').textContent;
const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
worker.onerror = (e) => console.error('Showcase server:', e.message, e.lineno);
const waiting = new Map(), mailers = new Set();
let n = 0;
worker.onmessage = ({ data }) => {
  if (data.mail) mailers.forEach((f) => f(data.mail));
  else if (data.crash) console.error(data.crash);
  else if (data.id) { waiting.get(data.id)(data); waiting.delete(data.id); }
};
setTransport((method, path, body, headers) => new Promise((ok) => { waiting.set(++n, ok); worker.postMessage({ id: n, method, path, body, headers }); }));
install('raven', __CARD_COPIES__);

function Mail({ signedIn }) {
  const [mail, set] = useState(null);
  useEffect(() => { const f = (m) => set(m); mailers.add(f); return () => mailers.delete(f); }, []);
  useEffect(() => { if (signedIn) set((m) => (m?.code ? null : m)); }, [signedIn]);
  if (!mail || (signedIn && mail.code)) return null;
  if (!mail.code) return <div className="mailbox high" role="status"><div><small>Showcase inbox, {mail.to}</small><p><b>{mail.subject}</b></p></div><button onClick={() => set(null)}>Dismiss</button></div>;
  return <div className="mailbox" role="status"><div><small>Showcase inbox, {mail.to}</small><strong>{mail.code}</strong><p>is your ShadowNet access code</p></div><button onClick={() => set(null)}>Dismiss</button></div>;
}
const accounts = [
  { label: 'Raven, field operative', username: 'raven', password: 'Nightfall-77', hint: 'Has a keycard, a burning message and an armed switch' },
  { label: 'Control, handler', username: 'control', password: 'Nightfall-77', hint: 'Command console and tamper lab' },
  { label: 'Raven under duress', username: 'raven', password: 'Daybreak-11', hint: 'Opens the decoy and alerts Control' },
];
createRoot(document.getElementById('root')).render(<App demo={{ accounts, Mail }} />);
