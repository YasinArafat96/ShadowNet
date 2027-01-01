// End-to-end tests of the real Express server over HTTP, with an in-memory
// database. Needs Node 22.15 or newer. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
const url = (p) => new URL(p, import.meta.url).href;
registerHooks({ resolve(s, ctx, next) {
  if (s === 'mongoose' || s === 'nodemailer') return { url: url(`../showcase/shims/${s}.js`), shortCircuit: true };
  if (s === 'express' && existsSync('/opt/node-tools/node_modules/express')) return next('/opt/node-tools/node_modules/express/index.js', ctx);
  return next(s, ctx);
} });
Object.assign(process.env, { MASTER_SECRET: 'x'.repeat(64), MASTER_SALT: 'ab'.repeat(16), GMAIL_USER: 'a@b.co', GMAIL_APP_PASSWORD: 'test', LAB_MODE: 'true', LOGIN_LIMIT: '500' });
const { createApp, boot } = await import('../server/src/app.js');
const { seedHandler, seedDemo, DEMO_PASSWORD, DEMO_DURESS } = await import('../server/src/seed.js');
const { store } = await import('../showcase/shims/mongoose.js');
const { outbox } = await import('../showcase/shims/nodemailer.js');
const C = await import('../shared/crypto/index.js');
const HP = { password: 'Handler-Pass-1', duress: 'Handler-Fake-2' };
const card = await C.rsaGenerate(2048);
const control = await seedHandler({ email: 'boss@gmail.com', ...HP });
await seedDemo(control, 'boss@gmail.com', { cardPub: C.rsaPubToJson(card.pub) });
await boot();
const srv = createApp().listen(0);
await new Promise((r) => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}/api`;
test.after(() => setTimeout(() => process.exit(), 50));

const client = (ua = 'Agent/1') => {
  let cookie = '';
  const call = async (method, path, body, extra = {}) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', 'x-shadownet': '1', 'user-agent': extra.ua ?? ua, cookie, ...extra.headers }, body: body && JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, set, http: r.status, ...(await r.json().then((j) => (Array.isArray(j) ? { list: j } : j))) };
  };
  const c = { get: (p, e) => call('GET', p, undefined, e), post: (p, b = {}, e) => call('POST', p, b, e), put: (p, b) => call('PUT', p, b), del: (p) => call('DELETE', p), get cookie() { return cookie; }, set cookie(v) { cookie = v; } };
  c.login = async (username, password) => {
    const l = await c.post('/auth/login', { username, password }); assert.equal(l.status, 200, l.error);
    await c.post('/auth/2fa/begin', { challenge: l.challenge, method: 'otp' });
    const v = await c.post('/auth/2fa/verify', { challenge: l.challenge, code: outbox.filter((m) => /^\d{6}/.test(m.subject)).at(-1).subject.slice(0, 6) }); assert.equal(v.status, 200, v.error);
    return c;
  };
  return c;
};
const raw = () => JSON.stringify(Object.fromEntries(Object.entries(store).map(([k, m]) => [k, [...m.values()]])));
const boss = await client().login('control', HP.password), raven = await client().login('raven', DEMO_PASSWORD), kes = await client().login('kestrel', DEMO_PASSWORD);
const alertTypes = async () => (await boss.get('/console/alerts')).list.map((a) => a.type);

test('no plaintext in the database', () => { const s = raw(); for (const w of ['Raven', 'boss@gmail', 'raven', 'lighthouse', 'marina', 'Istanbul', 'Broken Compass', DEMO_PASSWORD, 'locker 219']) assert.ok(!s.includes(w), w); });
test('registration waits for approval; then login works', async () => {
  const c = client(), form = { username: 'heron', email: 'heron@x.co', codename: 'Heron', sector: 'Cairo', handler: 'control', password: 'Password-123', duress: 'Password-456', contact: 'x', agencyContact: 'y' };
  assert.equal((await c.post('/auth/register', { ...form, duress: form.password })).status, 400);
  const r = await c.post('/auth/register', form); assert.equal(r.status, 200, r.error); assert.ok(r._trace.some((t) => t.alg === 'RSA' && t.data['private exponent d']));
  assert.equal((await c.post('/auth/register', form)).status, 409);
  assert.equal((await c.post('/auth/login', form)).status, 403);
  const u = (await boss.get('/console/accounts')).list.find((x) => x.codename === 'Heron'); assert.equal(u.status, 'pending'); assert.equal(u.email, 'heron@x.co'); const o = await boss.get('/ops'); assert.equal(o.requests.name, 'Heron'); assert.ok(o.requests.count >= 1); assert.ok((await alertTypes()).includes('ACCESS REQUEST')); assert.equal((await raven.get('/ops')).requests, null); assert.ok(outbox.some((m) => m.subject === 'A new agent asks for access'));
  assert.equal((await boss.post(`/console/accounts/${u.id}/approve`)).status, 200);
  await c.login('heron', form.password); assert.ok(outbox.some((m) => m.to === 'heron@x.co' && /approved/.test(m.subject))); assert.equal((await c.get('/auth/me')).codename, 'Heron');
  await boss.post(`/console/accounts/${u.id}/suspend`); assert.equal((await c.get('/auth/me')).status, 401);
  await boss.post(`/console/accounts/${u.id}/restore`); await c.login('heron', form.password);
  await boss.post(`/console/accounts/${u.id}/burn`); assert.equal((await boss.get('/console/accounts')).list.find((x) => x.id === u.id).sealed, 'Keys destroyed');
  assert.equal((await c.post('/auth/login', form)).status, 401);
  const back = await c.post('/auth/register', { ...form, password: 'Another-789' }); assert.equal(back.status, 200, back.error);
  const u2 = (await boss.get('/console/accounts')).list.find((x) => x.codename === 'Heron'); await boss.post(`/console/accounts/${u2.id}/approve`);
  await c.login('Heron@x.co', 'Another-789'); await c.login(' HERON ', 'Another-789'); assert.equal((await c.post('/auth/login', { username: 'heron', password: form.password })).status, 401);
});
test('forgot password: a one-time code sets a new password and nothing else', async () => {
  const c = client(), form = { username: 'osprey', email: 'osprey@x.co', codename: 'Osprey', sector: 'Cairo', handler: 'control', password: 'Password-123', duress: 'Password-456' };
  assert.equal((await c.post('/auth/register', form)).status, 200);
  const u = (await boss.get('/console/accounts')).list.find((x) => x.codename === 'Osprey'); await boss.post(`/console/accounts/${u.id}/approve`);
  const old = await client().login('osprey', form.password), codes = () => outbox.filter((m) => /password reset code/.test(m.subject)), tick = () => new Promise((r) => setTimeout(r, 20));
  const n = codes().length, none = await c.post('/auth/reset/begin', { username: 'nobody-here' }); await tick();
  const r = await c.post('/auth/reset/begin', { username: 'osprey@x.co' }); await tick();
  assert.equal(none.status, r.status); assert.deepEqual(Object.keys(none).sort(), Object.keys(r).sort());
  assert.equal(codes().length, n + 1); assert.equal(codes().at(-1).to, 'osprey@x.co'); const code = codes().at(-1).subject.slice(0, 6), bad = code === '111111' ? '222222' : '111111';
  await c.post('/auth/reset/begin', { username: 'osprey' }); await tick(); assert.equal(codes().length, n + 1); // one per minute
  const done = (x) => c.post('/auth/reset/finish', { challenge: r.challenge, code, password: 'Brand-new-789', ...x });
  assert.equal((await c.post('/auth/2fa/verify', { challenge: r.challenge, code })).status, 401); // cannot sign in with it
  assert.equal((await c.post('/auth/2fa/begin', { challenge: r.challenge, method: 'otp' })).status, 401);
  const l = await c.post('/auth/login', { username: 'osprey', password: form.password }); assert.equal((await done({ challenge: l.challenge })).status, 401);
  const w1 = await done({ code: bad }), w2 = await done({ challenge: none.challenge, code: bad }); assert.equal(w1.error, w2.error); assert.match(w1.error, /4 tries left/);
  assert.equal((await done({ password: 'short' })).status, 400); assert.equal((await done({ password: form.duress })).status, 400);
  const ok = await done({}); assert.equal(ok.status, 200, ok.error); assert.equal((await done({})).status, 401);
  assert.equal((await old.get('/auth/me')).status, 401); assert.ok((await alertTypes()).includes('PASSWORD RESET'));
  assert.equal((await c.post('/auth/login', form)).status, 401); await c.login('osprey', 'Brand-new-789'); assert.equal((await c.get('/auth/me')).codename, 'Osprey');
  const f = await c.post('/auth/reset/begin', { username: 'osprey' }); await tick(); const good = codes().at(-1).subject.slice(0, 6);
  for (let i = 0; i < 5; i++) await done({ challenge: f.challenge, code: good === '111111' ? '222222' : '111111' });
  assert.equal((await done({ challenge: f.challenge, code: good })).status, 401); // locked after 5 wrong tries
});
test('no session before the second factor; keycard works; wrong code fails', async () => {
  const c = client(), l = await c.post('/auth/login', { username: 'raven', password: DEMO_PASSWORD }); assert.deepEqual(l.methods, ['otp', 'keycard']); assert.equal((await c.get('/auth/me')).status, 401);
  assert.equal((await c.post('/auth/2fa/verify', { challenge: l.challenge, code: '000000' })).status, 401);
  const b = await c.post('/auth/2fa/begin', { challenge: l.challenge, method: 'keycard' });
  assert.equal((await c.post('/auth/2fa/verify', { challenge: l.challenge, answer: 'bad' })).status, 401);
  assert.equal((await c.post('/auth/2fa/verify', { challenge: l.challenge, answer: C.rsaDecrypt(b.cipher, card.priv) }, { ua: 'Other' })).status, 401);
  const v = await c.post('/auth/2fa/verify', { challenge: l.challenge, answer: C.rsaDecrypt(b.cipher, card.priv) }); assert.equal(v.status, 200); assert.match(v.set, /HttpOnly; SameSite=Strict/);
});
test('RBAC blocks operatives; CSRF header is required', async () => {
  for (const p of ['/console/accounts', '/console/alerts', '/console/ledger', '/lab/rows', '/switch/watch']) assert.equal((await raven.get(p)).status, 403, p);
  for (const p of ['/console/posture', '/console/rotate', '/console/scan', '/lab/attack', '/missions']) assert.equal((await raven.post(p)).status, 403, p);
  assert.equal((await raven.post('/auth/logout', {}, { headers: { 'x-shadownet': '' } })).status, 403);
});
test('create, view, edit; only the author can edit', async () => {
  const d = await raven.post('/dispatches', { title: 'T1', body: 'ঢাকা body' }); assert.equal(d.status, 200, d.error); assert.ok(d._trace.some((t) => t.alg === 'ElGamal'));
  let v = await kes.post(`/dispatches/${d.id}/open`); assert.equal(v.body, 'ঢাকা body'); assert.ok(v.seal.ok);
  assert.equal((await kes.put(`/dispatches/${d.id}`, { title: 'x', body: 'y' })).status, 403);
  await raven.put(`/dispatches/${d.id}`, { title: 'T2', body: 'new' }); v = await kes.post(`/dispatches/${d.id}/open`); assert.equal(v.title, 'T2'); assert.equal(v.edits, 1);
  const self = await raven.post('/dispatches', { title: 'S', body: 's', audience: 'self' }); assert.equal((await kes.post(`/dispatches/${self.id}/open`)).status, 404); assert.equal((await boss.post(`/dispatches/${self.id}/open`)).status, 404);
});
test('conversations: same audience, receipts, burn together', async () => {
  const orchid = await client().login('orchid', DEMO_PASSWORD), oid = (await orchid.get('/auth/me')).id, d = await raven.post('/dispatches', { title: 'Private', body: 'p', audience: 'direct', recipientId: oid });
  assert.equal((await kes.post('/dispatches', { replyTo: d.id, body: 'intruder' })).status, 404); assert.equal((await raven.post(`/dispatches/${d.id}/thread`)).receipts.length, 0);
  await orchid.post(`/dispatches/${d.id}/open`); assert.equal((await orchid.post('/dispatches', { replyTo: d.id, body: 'reply one' })).status, 200);
  assert.equal((await raven.get('/dispatches')).dispatches.find((x) => x.id === d.id).unreadReplies, 1); const t = await raven.post(`/dispatches/${d.id}/thread`); assert.equal(t.receipts[0].codename, 'Orchid'); assert.equal(t.replies[0].body, 'reply one'); assert.ok(t.replies[0].seal);
  assert.equal((await kes.post(`/dispatches/${t.replies[0].id}/open`)).status, 404); assert.equal((await orchid.post(`/dispatches/${d.id}/thread`)).receipts, null);
  await raven.del(`/dispatches/${d.id}`); assert.equal([...store.Dispatch.values()].find((x) => x._id === t.replies[0].id).cipher, null);
});
test('a reader can burn only their own copy', async () => {
  const d = await raven.post('/dispatches', { title: 'Shared', body: 'x' }); const before = (await kes.get('/dispatches')).hidden; await kes.post(`/dispatches/${d.id}/open`); assert.equal((await kes.del(`/dispatches/${d.id}`)).status, 403); assert.equal((await raven.post(`/dispatches/${d.id}/burn-mine`)).status, 400);
  assert.equal((await kes.post(`/dispatches/${d.id}/burn-mine`)).status, 200); assert.equal((await kes.post(`/dispatches/${d.id}/open`)).status, 404); { const f = await kes.get('/dispatches'); assert.ok(!f.dispatches.some((x) => x.id === d.id)); assert.equal(f.hidden, before); }
  assert.equal((await boss.post(`/dispatches/${d.id}/open`)).body, 'x'); assert.ok((await raven.del(`/dispatches/${d.id}`)).receipt.cipherHash);
});
test('photos are encrypted, checked, editable and burned', async () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from(C.randomBytes(3000))]).toString('base64');
  assert.equal((await raven.post('/dispatches', { title: 'a', body: 'b', photo: Buffer.from('<svg>').toString('base64') })).status, 400); assert.equal((await raven.post('/dispatches', { title: 'a', body: 'b', photo: Buffer.concat([Buffer.from([255, 216, 255]), Buffer.alloc(21000)]).toString('base64') })).status, 413);
  const d = await raven.post('/dispatches', { title: 'a', body: 'b', photo: jpg }); assert.equal((await kes.post(`/dispatches/${d.id}/open`)).photo.data, jpg); await raven.put(`/dispatches/${d.id}`, { title: 'a2', body: 'b' }); assert.equal((await kes.post(`/dispatches/${d.id}/open`)).photo.data, jpg);
  const row = store.Attachment.get(d.id); row.cipher[0].a = (row.cipher[0].a[0] === '1' ? '2' : '1') + row.cipher[0].a.slice(1); const v = await kes.post(`/dispatches/${d.id}/open`); assert.ok(v.photo.locked); assert.equal(v.body, 'b');
  await raven.del(`/dispatches/${d.id}`); assert.ok(!store.Attachment.has(d.id));
});
test('transport: ticket, gate check, flight, and the location changes only after landing', async () => {
  const T = await import('../shared/travel.js'), { SECTORS } = await import('../shared/sectors.js'); for (const c of Object.keys(SECTORS)) assert.ok(T.AIRPORT[c], c); assert.equal(new Set(Object.values(T.AIRPORT)).size, Object.keys(SECTORS).length); for (const c of T.CAPITALS) assert.ok(SECTORS[c], c);
  const orchid = await client().login('orchid', DEMO_PASSWORD), at = async () => (await orchid.get('/auth/me')).sector; assert.equal(await at(), 'Singapore');
  const free = T.cabin('Singapore', 'Paris', 'economy').flat().find((s) => s && !s.sold).id, sold = T.cabin('Singapore', 'Paris', 'economy').flat().find((s) => s?.sold).id, body = { to: 'Paris', way: 'economy', seat: free, cover: 'Mina Vale', meal: 'Halal' };
  for (const bad of [{ to: 'Atlantis' }, { to: 'Singapore' }, { way: 'rocket' }, { seat: sold }, { seat: '99Z' }, { cover: ' ' }]) assert.equal((await orchid.post('/transport', { ...body, ...bad })).status, 400, JSON.stringify(bad));
  const t = await orchid.post('/transport', body); assert.equal(t.status, 'issued', t.error); assert.equal(t.from, 'Singapore'); assert.ok(t.km > 10000 && t.km < 11000); assert.ok(!raw().includes('Mina Vale')); assert.equal((await orchid.post('/transport', body)).status, 409);
  assert.equal((await orchid.post(`/transport/${t.id}/arrive`)).status, 409); assert.equal((await raven.post(`/transport/${t.id}/board`)).status, 404); assert.equal(await at(), 'Singapore');
  await orchid.post('/keys/rotate'); const f = await orchid.post(`/transport/${t.id}/board`); assert.equal(f.status, 'flying', f.error); assert.equal(await at(), 'Singapore'); assert.equal((await orchid.del(`/transport/${t.id}`)).status, 409);
  assert.equal((await orchid.post(`/transport/${t.id}/arrive`)).status, 'used'); assert.equal(await at(), 'Paris'); assert.equal((await orchid.post(`/transport/${t.id}/arrive`)).status, 'used'); const d = await orchid.get('/transport'); assert.equal(d.here, 'Paris'); assert.equal(d.ticket, null); assert.equal(d.past[0].to, 'Paris');
  assert.ok((await boss.get('/ops')).stations.some((s) => s.sector === 'Paris' && s.names.includes('Orchid')));
  // the browser is closed during the flight: the server lands the plane
  const b = await orchid.post('/transport', { to: 'Singapore', way: 'cargo', cover: 'Mina Vale' }); await orchid.post(`/transport/${b.id}/board`); const { get, put } = await import('../server/src/vault.js'), { Ticket } = await import('../server/src/models.js'), row = await get(Ticket, b.id); row.boardedAt -= 60000; await put(Ticket, row); await new Promise((r) => setTimeout(r, 4600)); assert.equal(await at(), 'Singapore');
  const c = await orchid.post('/transport', { to: 'Tokyo', way: 'cargo', cover: 'X' }); const typed = await orchid.put('/dossier', { sector: 'Hanoi' }); assert.equal(typed.status, 403); assert.equal(await at(), 'Singapore'); assert.equal((await orchid.put('/dossier', { sector: 'Singapore', contact: 'New box' })).status, 200); assert.equal((await orchid.del(`/transport/${c.id}`)).status, 200);
});
test("God's eye: only a signed-in agent gets the map settings; links are read correctly", async () => {
  assert.equal((await client().get('/eye')).status, 401); const r = await raven.get('/eye'); assert.equal(r.status, 200); assert.equal(r.key, '');
  const { readPoint } = await import('../shared/places.js'); assert.deepEqual(readPoint('23.7605, 90.3785'), { lat: 23.7605, lng: 90.3785 }); assert.deepEqual(readPoint('https://www.google.com/maps/@-33.85,151.21,17z'), { lat: -33.85, lng: 151.21 }); assert.deepEqual(readPoint('https://www.google.com/maps/place/X/@1.0,2.0,17z/data=!3m1!4b1!4m6!3d48.8584!4d2.2945'), { lat: 48.8584, lng: 2.2945 }); assert.equal(readPoint('Dhaka'), null); assert.equal(readPoint('123, 999'), null);
});
test('voice messages: masked, encrypted, limited plays, cracked instead of burned', async () => {
  const voice = { mask: 'baron', place: 'rain', pitch: 0.3, rate: 0.9 }, base = { title: 'Whisper', body: 'Leave the hotel now', audience: 'network' };
  for (const bad of [{ mask: 'nobody' }, { place: 'moon' }, { pitch: 9 }, { rate: 'x' }]) assert.equal((await raven.post('/dispatches', { ...base, voice: { ...voice, ...bad } })).status, 400); assert.equal((await raven.post('/dispatches', { ...base, body: 'x'.repeat(700), voice })).status, 400);
  const d = await raven.post('/dispatches', { ...base, voice }); assert.ok((await kes.get('/dispatches')).dispatches.find((x) => x.id === d.id).voice); assert.ok(!raw().includes('baron')); const v = await kes.post(`/dispatches/${d.id}/open`); assert.deepEqual(v.voice, voice); assert.equal(v.body, base.body); assert.ok(v.seal.ok); assert.equal((await raven.put(`/dispatches/${d.id}`, base)).status, 400);
  await raven.post('/keys/rotate'); assert.ok((await kes.post(`/dispatches/${d.id}/open`)).seal.ok); assert.equal((await raven.del(`/dispatches/${d.id}`)).receipt.reason, 'Cracked by the author'); assert.equal(store.Dispatch.get(d.id).cipher, null);
  const once = await raven.post('/dispatches', { ...base, voice, maxReads: 1 }); assert.equal((await kes.post(`/dispatches/${once.id}/open`)).burning, true); assert.equal((await kes.post(`/dispatches/${once.id}/open`)).status, 'burned');
});
test('missions: offer, travel, briefing only in the city, steps, report', async () => {
  const { POOL } = await import('../server/src/services/missionPool.js'), { CITIES } = await import('../shared/cities.js'); assert.equal(new Set(POOL.map((t) => t.id)).size, POOL.length);
  for (const t of POOL) for (const p of [t.A, t.B]) assert.ok(CITIES[t.city]?.places.some((x) => x[0] === p), `${t.city} ${p}`);
  const jun = await client().login('juniper', DEMO_PASSWORD), d = await jun.get('/field'); assert.equal(d.offers.length, 5); assert.equal(new Set(d.offers.map((o) => o.pool)).size, 5); assert.equal(d.active, null); assert.notDeepEqual((await jun.get('/field?round=1')).offers, d.offers);
  const o = d.offers.find((x) => x.city !== 'Nairobi'), t = POOL.find((x) => x.id === o.pool); assert.ok(!JSON.stringify(d).includes(t.situation)); const a = await jun.post('/field', { pool: o.pool }); assert.equal(a.city, o.city, a.error); assert.equal(a.here, false); assert.ok(!a.briefing && !a.steps); assert.equal((await jun.post('/field', { pool: 'p1' })).status, 409);
  const id = a.id, send = (kind, answer) => jun.post(`/field/${id}/step`, { kind, answer }); assert.equal((await jun.get('/ops')).job.name, t.name);
  // not in the city: no briefing, and the city map does not tell it either
  const no = await jun.post(`/field/${id}/brief`); assert.equal(no.status, 403); assert.match(no.error, new RegExp(t.city)); const pin = (await jun.get(`/missions/${encodeURIComponent(t.city)}`)).list.find((m) => m.name === t.name); assert.equal(pin.brief, null); assert.equal(pin.lead, 'Juniper'); assert.equal((await send('walk')).status, 409); assert.equal((await raven.post(`/field/${id}/brief`)).status, 404); assert.ok(!raw().includes(t.name));
  const k = await jun.post('/transport', { to: t.city, way: 'cargo', cover: 'X' }); await jun.post(`/transport/${k.id}/board`); await jun.post(`/transport/${k.id}/arrive`);
  const b = await jun.post(`/field/${id}/brief`); assert.equal(b.briefing.situation, t.situation, b.error); assert.equal(b.steps.length, 5); assert.ok(!JSON.stringify(b.steps).includes('answer')); assert.equal((await send('report', 'too early')).status, 409);
  let r = await send('walk'); assert.equal(r.active.step, 1); r = await send('phrase', t.wrong[0]); assert.equal(r.ok, false); assert.equal(r.slips, 1); await jun.post('/keys/rotate'); r = await send('phrase', t.reply); assert.equal(r.ok, true); r = await send('walk'); const s = r.active.steps[3]; assert.equal(s.kind, 'safe');
  assert.equal((await send('safe', '1')).ok, false); r = await send('safe', String(C.modPow(BigInt(s.c), BigInt(s.d), BigInt(s.n)))); assert.equal(r.ok, true); assert.equal((await send('report', 'x')).status, 400); r = await send('report', 'Everything went well.'); assert.equal(r.finished.points, Math.max(50, t.risk * 100 - 50)); assert.equal(r.done.length, 1);
  assert.ok((await boss.get('/dispatches')).dispatches.some((x) => x.title === `Report: ${t.name}` && x.author.codename === 'Juniper')); assert.equal((await jun.get('/ops')).job, null); assert.ok(!(await jun.get('/field')).offers.some((x) => x.pool === t.id));
  // a handler plans an open mission, one agent takes it, gives it back, and it is offered again
  const m = await boss.post('/missions', { name: 'Open Door', brief: 'Count the boats.', sector: t.city, x: 500, y: 300, inHours: 6, hours: 12, lead: 'offer' }); assert.equal(m.status, 200, m.error); const offer = (await kes.get('/field')).offers[0]; assert.equal(offer.mission, m.id); const e = await jun.post('/field', { mission: m.id }); assert.equal(e.name, 'Open Door', e.error); assert.equal((await kes.post('/field', { mission: m.id })).status, 409);
  assert.equal((await jun.post(`/field/${e.id}/brief`)).briefing.situation, 'Count the boats.'); assert.equal((await jun.del(`/field/${e.id}`)).status, 200); assert.equal((await kes.get('/field')).offers[0].mission, m.id);
});
test('picture drops: only the chosen agent collects, once, sealed and swept', async () => {
  const X = await import('../shared/crypto/pixels.js'), who = (await raven.get('/contacts')).list, to = who.find((p) => p.codename === 'Kestrel').id, cover = { scene: 'desert', seed: 5, w: 600, h: 400 };
  const film = X.filmToText(X.expose([{ content: X.pack({ k: 'text', t: 'meet at nine' }), pass: 'secret word' }], 600, 400)), body = { to, sector: 'Lisbon', place: 1, hours: 1, once: true, note: 'under the bench', cover, film };
  for (const bad of [{ to: 'x' }, { sector: 'Nowhere' }, { place: 999 }, { hours: 5 }, { film: '' }, { cover: { scene: 'other', seed: 1, w: 600, h: 400 } }, { cover: { ...cover, w: 9000 } }]) assert.equal((await raven.post('/drops', { ...body, ...bad })).status, 400);
  const before = (await kes.get('/ops')).drops, d = await raven.post('/drops', body); assert.equal(d.status, 200, d.error); assert.equal((await kes.get('/ops')).drops, before + 1); assert.ok(!raw().includes('under the bench'));
  assert.equal((await boss.post(`/drops/${d.id}/collect`)).status, 404); assert.equal((await raven.post(`/drops/${d.id}/collect`)).status, 404); assert.equal((await boss.del(`/drops/${d.id}`)).status, 404);
  const got = await kes.post(`/drops/${d.id}/collect`); assert.equal(got.status, 200, got.error); assert.equal(got.note, 'under the bench'); assert.equal(got.from, 'Raven');
  const px = new Uint8ClampedArray(600 * 400 * 4).fill(90); X.develop(px, X.filmFromText(got.film, 600, 400)); assert.equal(X.reveal(px, 600, 400, 'secret word').info.t, 'meet at nine');
  assert.equal((await kes.post(`/drops/${d.id}/collect`)).status, 410); assert.ok(!store.DropFilm.has(d.id)); assert.equal((await raven.get('/drops')).list.find((x) => x.id === d.id).status, 'collected');
  const e = await raven.post('/drops', { ...body, once: false }); store.DropFilm.get(e.id).film = 'AAAA'; assert.equal((await kes.post(`/drops/${e.id}/collect`)).status, 409); // changed in the database
  assert.equal((await raven.del(`/drops/${e.id}`)).status, 200); assert.ok(!store.DropFilm.has(e.id));
  const digest = 'ab'.repeat(32), { sigs } = await raven.post('/drops/sign', { digests: [digest] }); assert.equal((await kes.post('/drops/verify', { digest, sig: sigs[0] })).by, 'Raven');
  assert.equal((await kes.post('/drops/verify', { digest: 'cd'.repeat(32), sig: sigs[0] })).ok, false); assert.equal((await kes.post('/drops/verify', { digest, sig: { ...sigs[0], by: to } })).ok, false);
});
test('flash finds its reader once; priority and mission stay secret in the database', async () => {
  assert.equal((await kes.get('/ops')).flash, null); const m = (await raven.get('/missions/Istanbul')).list[0]; const d = await raven.post('/dispatches', { title: 'Run', body: 'now', priority: 'flash', missionId: m.id }); const f = (await kes.get('/ops')).flash; assert.equal(f.id, d.id); assert.equal(f.from, 'Raven');
  assert.equal((await raven.get('/ops')).flash, null); const v = await kes.post(`/dispatches/${d.id}/open`); assert.equal(v.mission.name, m.name); assert.ok(v.essential); assert.equal((await kes.get('/ops')).flash, null); assert.ok(!/"flash"/.test(raw())); await raven.del(`/dispatches/${d.id}`);
});
test('burn after reading, even with 5 readers at once', async () => {
  const d = await raven.post('/dispatches', { title: 'Burn', body: 'once', maxReads: 1 });
  assert.equal((await kes.get('/dispatches')).dispatches.find((x) => x.id === d.id).title, null);
  const all = await Promise.all(Array.from({ length: 5 }, () => kes.post(`/dispatches/${d.id}/open`))); assert.equal(all.filter((x) => x.body === 'once').length, 1);
  const r = [...store.Dispatch.values()].find((x) => x._id === d.id); assert.equal(r.cipher, null); assert.equal(r.sig, null); assert.ok(r.receipt.cipherHash);
});
test('duress shows only the decoy and alerts the handler', async () => {
  const c = await client().login('raven', DEMO_DURESS); assert.deepEqual((await c.get('/auth/me')).desk, true); assert.ok((await c.get('/desk')).shipments.length);
  for (const p of ['/dispatches', '/dossier', '/keys', '/ops']) assert.equal((await c.get(p)).status, 404);
  assert.ok((await alertTypes()).includes('DURESS TRIGGERED')); assert.equal((await raven.get('/auth/me')).status, 401); await raven.login('raven', DEMO_PASSWORD);
});
test('dossier round trip; crimson alerts and hides non-essential dispatches', async () => {
  assert.equal((await raven.put('/dossier', { safehouse: 'New place', threat: 'crimson' })).status, 200); assert.equal((await raven.get('/dossier')).safehouse, 'New place');
  assert.ok((await alertTypes()).includes('THREAT LEVEL CRIMSON'));
  const f = await raven.get('/dispatches'); assert.equal(f.posture, 'crimson'); assert.ok(f.hidden > 0); assert.ok(f.dispatches.every((d) => d.mine || d.essential || d.status !== 'live'));
  assert.ok(!(await kes.get('/dispatches')).dispatches.some((d) => d.title === 'Contact made at the bazaar'));
  await raven.put('/dossier', { threat: 'green' }); assert.ok((await kes.get('/dispatches')).dispatches.some((d) => d.title === 'Contact made at the bazaar'));
});
test('dead-man switch: warnings, grace, letters for different people, recall', async () => {
  const kid = (await kes.get('/auth/me')).id, id = (await raven.get('/auth/me')).id, wall = async () => (await boss.get('/switch/watch')).list.find((x) => x.codename === 'Raven');
  const letters = [{ to: 'handler', title: 'Dark', body: 'locker' }, { to: kid, title: 'Run', body: 'boat' }];
  assert.equal((await raven.put('/switch', { letters: [], intervalMs: 60000, armed: true })).status, 400); assert.equal((await raven.put('/switch', { letters, intervalMs: 60000, armed: true })).status, 200); assert.equal((await wall()).letters.length, 0);
  const { put, get } = await import('../server/src/vault.js'), M = await import('../server/src/models.js'), wait = () => new Promise((r) => setTimeout(r, 4600));
  const age = async (ms) => { const row = await get(M.Contingency, id); row.lastCheckIn -= ms; await put(M.Contingency, row); };
  const mails = outbox.length; await age(47000); await wait(); assert.ok(outbox.slice(mails).some((m) => /^Reminder/.test(m.subject)));
  await age(10000); await wait(); assert.equal((await wall()).triggeredAt, null); // inside the grace period
  assert.equal((await kes.get('/switch/inbox')).list.length, 0); await age(20000); await wait();
  assert.equal((await wall()).letters[0].body, 'locker'); assert.equal((await wall()).letters.length, 1); assert.equal((await kes.get('/switch/inbox')).list[0].body, 'boat'); assert.equal((await kes.get('/ops')).letters, 1); assert.ok((await raven.get('/ops')).self.triggeredAt);
  assert.ok((await alertTypes()).includes('OPERATIVE WENT DARK')); await kes.post('/keys/rotate'); assert.equal((await kes.get('/switch/inbox')).list[0].body, 'boat');
  await raven.post('/switch/checkin'); assert.equal((await wall()).letters.length, 0); assert.equal((await kes.get('/switch/inbox')).list.length, 0); assert.deepEqual((await raven.get('/switch')).log.slice(-2).map((x) => x.kind), ['dark', 'missed']);
});
test('duress check-in looks the same, protects the switch and warns the handler', async () => {
  const letters = [{ to: 'handler', title: 'T', body: 'b' }], base = { letters, intervalMs: 86400000 }; assert.equal((await raven.put('/switch', { ...base, armed: true, newPin: '2468', newDuress: '2468' })).status, 400); assert.equal((await raven.put('/switch', { ...base, armed: true, newPin: '2468', newDuress: '1357' })).status, 200);
  assert.equal((await raven.put('/switch', { ...base, armed: false })).status, 401); assert.equal((await raven.post('/switch/checkin', { pin: '0000' })).status, 401); const n = (await alertTypes()).filter((t) => t === 'DURESS CHECK-IN').length;
  const good = await raven.post('/switch/checkin', { pin: '2468' }), forced = await raven.post('/switch/checkin', { pin: '1357' }); assert.equal(good.status, 200); assert.deepEqual(Object.keys(good).sort(), Object.keys(forced).sort()); assert.deepEqual(good._trace?.map((t) => t.title.replace(/\w{8} /, '')), forced._trace?.map((t) => t.title.replace(/\w{8} /, '')));
  assert.equal((await alertTypes()).filter((t) => t === 'DURESS CHECK-IN').length, n + 1); assert.deepEqual((await raven.get('/switch')).log.slice(-2).map((x) => x.kind), ['on time', 'on time']); assert.equal((await raven.put('/switch', { ...base, armed: true, pin: '2468' })).status, 423); await raven.post('/switch/checkin', { pin: '2468' }); assert.equal((await raven.put('/switch', { ...base, armed: true, pin: '2468' })).status, 200);
});
test('the duress PIN locks the letters until a check-in with the real PIN', async () => {
  const same = (x) => { const { log, lastCheckIn, dueAt, _trace, ...rest } = x; return rest; };
  assert.equal((await raven.put('/switch', { letters: [{ to: 'handler', title: 'Secret title', body: 'locker 88' }], intervalMs: 86400000, armed: true, pin: '2468' })).status, 200);
  const calm = await raven.get('/switch'); assert.deepEqual(calm.letters, []); assert.equal(calm.count, 1); // nothing leaks without a PIN
  assert.equal((await raven.post('/switch/open')).status, 401); assert.equal((await raven.post('/switch/open', { pin: '2468' })).letters[0].body, 'locker 88');
  await raven.post('/switch/checkin', { pin: '1357' }); assert.deepEqual(same(await raven.get('/switch')), same(calm)); // the screen gives no hint
  const a = await raven.post('/switch/open', { pin: '1357' }), b = await raven.post('/switch/open', { pin: '2468' }); assert.equal(a.status, 423); assert.equal(b.status, 423); assert.equal(a.error, b.error); assert.ok(!a.letters && !b.letters);
  for (const pin of ['1357', '2468']) for (const armed of [true, false]) assert.equal((await raven.put('/switch', { letters: [{ to: 'handler', title: 'x', body: 'changed by the enemy' }], intervalMs: 86400000, armed, pin })).status, 423);
  assert.equal((await raven.get('/switch')).armed, true);
  await raven.post('/switch/checkin', { pin: '1357' }); assert.equal((await raven.post('/switch/open', { pin: '2468' })).status, 423); // still locked
  await raven.post('/switch/checkin', { pin: '2468' }); assert.equal((await raven.post('/switch/open', { pin: '2468' })).letters[0].body, 'locker 88');
  const n = (await alertTypes()).filter((t) => t === 'DURESS CHECK-IN').length; assert.equal((await raven.post('/switch/open', { pin: '1357' })).status, 423); assert.equal((await alertTypes()).filter((t) => t === 'DURESS CHECK-IN').length, n + 1); // opening with it locks and warns too
  await raven.post('/switch/checkin', { pin: '2468' }); assert.equal((await raven.put('/switch', { intervalMs: 86400000, armed: false, pin: '2468' })).status, 200); assert.equal((await raven.post('/switch/open', { pin: '2468' })).letters[0].body, 'locker 88'); // off keeps the letters
  assert.equal((await raven.put('/switch', { intervalMs: 86400000, armed: true, pin: '2468' })).status, 200);
});
test('locked letters are still released when the timer runs out', async () => {
  await kes.put('/switch', { letters: [{ to: 'handler', title: 'T', body: 'still arrives' }], intervalMs: 60000, armed: true, newPin: '1111', newDuress: '2222' }); await kes.post('/switch/checkin', { pin: '2222' }); const { put, get } = await import('../server/src/vault.js'), M = await import('../server/src/models.js'), row = await get(M.Contingency, (await kes.get('/auth/me')).id); row.lastCheckIn -= 82000; await put(M.Contingency, row); await new Promise((r) => setTimeout(r, 4600));
  assert.equal((await boss.get('/switch/watch')).list.find((x) => x.codename === 'Kestrel').letters[0]?.body, 'still arrives'); await kes.post('/switch/checkin', { pin: '1111' });
});
test('missions: need to know, handler only planning, encrypted city', async () => {
  const ist = (await raven.get('/missions/Istanbul')).list; assert.deepEqual([...new Set(ist.map((m) => m.state))].sort(), ['finished', 'ongoing', 'upcoming']);
  assert.ok(ist.find((m) => m.lead === 'Raven').brief); assert.equal(ist.find((m) => m.lead === 'Orchid').brief, null); assert.ok((await boss.get('/missions/Istanbul')).list.every((m) => m.brief));
  const me = (await raven.get('/auth/me')).id, form = { name: 'Test Run', brief: 'secret briefing', sector: 'Cairo', x: 500, y: 300, lead: me, inHours: 6, hours: 12 };
  assert.equal((await raven.post('/missions', form)).status, 403); assert.equal((await boss.post('/missions', { ...form, x: 5000 })).status, 400); const { id } = await boss.post('/missions', form);
  assert.equal((await boss.post(`/missions/${id}/change`, { action: 'finish' })).status, 409); await boss.post(`/missions/${id}/change`, { action: 'start' }); await boss.post(`/missions/${id}/change`, { action: 'finish', outcome: 'failed' });
  assert.equal((await raven.get('/missions/Cairo')).list[0].outcome, 'failed'); assert.equal((await raven.get('/missions/Atlantis')).status, 404); for (const w of ['secret briefing', 'Test Run', 'Red Guidebook', 'Cairo']) assert.ok(!raw().includes(w), w);
});
const dir = async (c, title) => (await c.get('/directives')).list.find((d) => d.title === title);
test('standard directive: 3 of 4 keys open it, 2 do not; signed confirmation', async () => {
  const { id } = await dir(raven, 'Broken Compass'); await raven.post(`/directives/${id}/turn`); assert.equal((await dir(raven, 'Broken Compass')).order, null);
  assert.equal((await raven.post(`/directives/${id}/turn`)).status, 409); assert.equal((await raven.post(`/directives/${id}/confirm`)).status, 409); await boss.post(`/directives/${id}/turn`); assert.match((await dir(raven, 'Broken Compass')).order, /Close every safehouse/);
  assert.equal((await raven.post(`/directives/${id}/confirm`)).status, 200); assert.deepEqual((await dir(boss, 'Broken Compass')).holders.find((h) => h.codename === 'Raven').confirmed.ok, true);
});
test('urgent directive: late keys spring back, fast keys open it', async () => {
  const jun = await client().login('juniper', DEMO_PASSWORD), bas = await client().login('basalt', DEMO_PASSWORD), { put, get } = await import('../server/src/vault.js'), M = await import('../server/src/models.js'), { id } = await dir(raven, 'Red Lantern');
  assert.equal((await raven.get('/ops')).urgent.id, id); await raven.post(`/directives/${id}/turn`); let d = await dir(raven, 'Red Lantern'); assert.ok(d.windowEnds > Date.now()); const row = await get(M.Protocol, id); row.startedAt -= 61000; await put(M.Protocol, row);
  d = await dir(raven, 'Red Lantern'); assert.equal(d.holders.filter((h) => h.turned).length, 0); assert.equal(d.slips, 1); await jun.post(`/directives/${id}/turn`); d = await dir(raven, 'Red Lantern'); assert.equal(d.holders.filter((h) => h.turned).length, 1);
  await raven.post(`/directives/${id}/turn`); await bas.post(`/directives/${id}/turn`); assert.match((await dir(raven, 'Red Lantern')).order, /7 MHz/); assert.equal((await dir(boss, 'Red Lantern')).status, 'open');
});
test('an operative asks for a decision; refusal, expiry and cancel destroy it', async () => {
  const kid = (await kes.get('/auth/me')).id, make = (title, x = {}) => raven.post('/directives', { title, reason: 'because', order: 'sealed text', holders: [kid], k: 2, type: 'standard', limitMs: 3600000, ...x });
  assert.equal((await make('A', { reason: '' })).status, 400); const a = await make('A'); assert.equal(a.status, 200, a.error); assert.ok((await dir(kes, 'A')).request); assert.equal((await dir(boss, 'A')).order, null); assert.equal((await boss.post(`/directives/${a.id}/turn`)).status, 404);
  assert.equal((await kes.post(`/directives/${a.id}/refuse`, { reason: '' })).status, 400); await kes.post(`/directives/${a.id}/refuse`, { reason: 'too risky' }); let d = await dir(raven, 'A'); assert.equal(d.status, 'refused'); assert.equal(d.holders.find((h) => h.id === kid).reason, 'too risky'); assert.equal((await raven.post(`/directives/${a.id}/turn`)).status, 410); assert.ok(!store.Protocol.get(a.id).cipher.order);
  const b = await make('B'), { put, get } = await import('../server/src/vault.js'), M = await import('../server/src/models.js'), row = await get(M.Protocol, b.id); row.deadline = Date.now() - 1; await put(M.Protocol, row); await new Promise((r) => setTimeout(r, 4600)); assert.equal((await dir(raven, 'B')).status, 'expired');
  const c = await make('C'); assert.equal((await kes.post(`/directives/${c.id}/cancel`)).status, 404); assert.equal((await boss.post(`/directives/${c.id}/cancel`)).status, 200); assert.equal((await dir(raven, 'C')).status, 'cancelled');
  await kes.post('/directives/live', { holding: null }); const e = await make('E'); await kes.post('/directives/live', { holding: e.id }); assert.deepEqual((await raven.post('/directives/live', {}))[e.id].holding, [kid]); assert.ok(!raw().includes('sealed text'));
});
test('key rotation re-encrypts everything', async () => {
  const before = (await raven.get('/keys')).list; const r = await raven.post('/keys/rotate'); assert.equal(r.status, 200, r.error); assert.ok(r.records >= 4); assert.equal(r.skipped, 0);
  const after = (await raven.get('/keys')).list; assert.equal(after.length, before.length + 3); assert.equal(after.filter((k) => k.destroyed).length, before.filter((k) => k.destroyed).length + 3);
  assert.equal((await raven.get('/dossier')).safehouse, 'New place'); const d = (await kes.get('/dispatches')).dispatches.find((x) => x.title === 'Contact made at the bazaar'); assert.ok((await kes.post(`/dispatches/${d.id}/open`)).seal.ok);
  assert.match((await dir(raven, 'Broken Compass')).order, /Close/); assert.ok((await dir(raven, 'Broken Compass')).holders.find((h) => h.codename === 'Raven').confirmed.ok);
  await boss.post('/console/rotate'); let j; do { await new Promise((z) => setTimeout(z, 300)); j = await boss.get('/console/rotate'); } while (!j.done); assert.equal(j.errors, 0); assert.ok(j.records > 10); assert.ok((await boss.get('/dossier')).codename === 'Control');
  const x = await raven.post('/keys/export', { passphrase: 'Export-pass-9' }); assert.ok(JSON.parse(C.unwrapWithPassphrase(x, 'Export-pass-9')).RSA);
});
test('all three database attacks are caught, and restore works', async () => {
  assert.equal((await boss.post('/console/scan')).bad.length, 0); const rows = (await boss.get('/lab/rows')).list; const D = rows.find((r) => r.model === 'Dispatch'), U = rows.filter((r) => r.model === 'User');
  const me = (await kes.get('/auth/me')).id;
  for (const a of [{ ...D, kind: 'bit' }, { model: 'User', id: me, kind: 'role' }, { ...U.find((u) => u.id !== me), kind: 'swap' }]) { const r = await boss.post('/lab/attack', a); assert.equal(r.status, 200, r.error); assert.notEqual(r.storedTag, r.newTag); }
  assert.equal((await kes.get('/console/accounts')).status, 409); assert.equal((await boss.post(`/dispatches/${D.id}/open`)).status, 409);
  assert.equal((await boss.get('/dispatches')).dispatches.find((d) => d.id === D.id).status, 'tampered'); assert.ok((await alertTypes()).includes('TAMPER ALERT'));
  const s = await boss.post('/console/scan'); assert.equal(s.bad.length, 3); assert.ok(s.chain.ok); await boss.post('/lab/restore'); assert.equal((await boss.post('/console/scan')).bad.length, 0); assert.equal((await kes.get('/auth/me')).status, 200);
});
test('stolen cookies are useless; ledger chain detects deletion', async () => {
  const h = await boss.post('/lab/hijack'); assert.deepEqual(h.list?.map((x) => x.blocked) ?? h, [false, true, true, true, true]);
  const thief = client('Thief/9'); thief.cookie = kes.cookie; assert.equal((await thief.get('/auth/me')).status, 401); assert.equal((await kes.get('/auth/me')).status, 401); assert.ok((await alertTypes()).includes('SESSION HIJACK BLOCKED'));
  const k = [...store.Ledger.keys()][3], e = store.Ledger.get(k); store.Ledger.delete(k); assert.equal((await boss.post('/console/scan')).chain.ok, false); store.Ledger.set(k, e); assert.ok((await boss.post('/console/scan')).chain.ok);
});
test('password change, panic wipe, lockout', async () => {
  const c = await client().login('orchid', DEMO_PASSWORD); assert.equal((await c.put('/dossier/password', { current: DEMO_PASSWORD, next: DEMO_DURESS, which: 'real' })).status, 400); assert.equal((await c.put('/dossier/password', { current: DEMO_PASSWORD, next: 'Brand-new-55', which: 'real' })).status, 200);
  await c.login('orchid', 'Brand-new-55'); await c.post('/auth/panic'); assert.equal((await c.get('/auth/me')).status, 401);
  let r; for (let i = 0; i < 6; i++) r = await c.post('/auth/login', { username: 'juniper', password: 'wrong-pass-1' }); assert.equal(r.status, 429);
});
