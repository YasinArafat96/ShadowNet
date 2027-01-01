// SHOWCASE ONLY: runs the real server code in a browser worker.
import { createApp, boot } from '../server/src/app.js';
import { addToPool } from '../server/src/kmm.js';
import { serial } from '../server/src/lock.js';
import { Protocol, User } from '../server/src/models.js';
import * as protocol from '../server/src/services/protocol.js';
import { get, list } from '../server/src/vault.js';
import { seedDemo, seedHandler } from '../server/src/seed.js';

globalThis.onShadownetMail = (m) => postMessage({ mail: { to: m.to, code: /^\d{6}/.test(m.subject) ? m.subject.slice(0, 6) : null, subject: m.subject } });
let cookie = '';
const ready = (async () => {
  addToPool(__PRIMES__);
  const id = await seedHandler({ email: 'control@example.com', password: 'Nightfall-77', duress: 'Daybreak-11' });
  await seedDemo(id, 'control@example.com', { cardPub: __CARD_PUB__ });
  await boot();
  postMessage({ ready: true });
  return createApp();
})();
ready.catch((e) => postMessage({ crash: String(e.stack ?? e) }));
// SHOWCASE ONLY: one visitor cannot be four people, so after they turn a key the
// computer plays the other holders. The real project has no such code.
const wake = new Map();
setInterval(() => serial(async () => {
  for (const [id, next] of wake) {
    const p = await get(Protocol, id).catch(() => null);
    if (!p || !['sealed', 'open'].includes(p.status) || (p.status === 'sealed' && !p.shares.some((s) => s.turnedAt))) { wake.delete(id); continue; }
    const who = p.status === 'sealed' ? p.shares.find((s) => !s.turnedAt && !s.refusedAt) : p.shares.find((s) => s.turnedAt && !s.ack && next.bots.has(s.userId));
    if (!who) { wake.delete(id); continue; }
    next.bots.add(who.userId);
    for (const s of p.shares) if (next.bots.has(s.userId)) protocol.touch(s.userId);
    if (p.status === 'sealed') protocol.touch(who.userId, id);
    if (Date.now() < next.at) continue;
    const user = await get(User, who.userId);
    await (p.status === 'sealed' ? protocol.turn(user, id) : protocol.acknowledge(user, id));
    next.at = Date.now() + 2600;
  }
}).catch(() => {}), 700);
onmessage = async ({ data: { id, method, path, body, headers } }) => {
  const app = await ready, out = { status: 200, headers: {} };
  const res = {
    status: (s) => ((out.status = s), res),
    setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; if (k === 'Set-Cookie') cookie = v.split(';')[0]; },
    json: (b) => { postMessage({ id, status: out.status, body: JSON.parse(JSON.stringify(b)), expires: out.headers['x-session-expires'] }); return res; },
  };
  const turned = path.match(/^\/directives\/(\w+)\/turn$/); if (turned) wake.set(turned[1], { at: Date.now() + 4200, bots: new Set() });
  app({ method, url: '/api' + path, ip: '127.0.0.1', headers: { ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])), cookie, 'user-agent': 'Showcase' }, body: body ?? {} }, res, (e) => res.status(e ? 500 : 404).json({ error: e?.message ?? 'Not found' }));
};
