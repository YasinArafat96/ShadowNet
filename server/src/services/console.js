/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 7  ·  HANDLER COMMAND CONSOLE AND FULL DATABASE MAC AUDIT       ║
   ║  Approve, suspend and burn accounts, set the global threat posture,      ║
   ║  force key rotation, and scan every row in the database for tampering.   ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { randomHex } from '../../../shared/crypto/index.js';
import { raise, record, verifyChain } from '../audit.js';
import * as kmm from '../kmm.js';
import { fail, serial } from '../lock.js';
import { sendNotice } from '../mailer.js';
import { ALL, Alert, Dispatch, Setting, User } from '../models.js';
import { revokeAll } from '../session.js';
import { blindIndex, forgetTamper, get, intact, list, put } from '../vault.js';
import { SECTORS } from '../../../shared/sectors.js';
import { LEVELS, globalPosture, readThreat, worst } from './dossier.js';
import { findFlash, people } from './dispatch.js';

export async function accounts() {
  const out = [];
  for (const u of await list(User, {}, { sort: { createdAt: 1 } })) {
    const base = { id: u._id, role: u.role, status: u.status, createdAt: u.createdAt, handlerId: u.handlerId };
    if (u._tampered) { out.push({ ...base, tampered: true }); continue; }
    try {
      Object.assign(base, await kmm.rsaOpen(u.enc, u.rsaKid, ['codename', 'username', 'sector']), { threat: await readThreat(u) });
      if (u.status === 'pending') Object.assign(base, await kmm.rsaOpen(u.enc, u.rsaKid, ['email', 'contact', 'agencyContact', 'handlerBinding']));
    } catch (e) { base.sealed = e.status === 410 ? 'Keys destroyed' : 'Keys suspended'; }
    out.push(base);
  }
  return out;
}

// Sends news by email without making anybody wait for Gmail.
async function tell(id, subject, text) {
  const u = await get(User, id), { email } = await kmm.rsaOpen(u.enc, u.rsaKid, ['email']);
  sendNotice(email, subject, text).catch((e) => console.error('Notice:', e.message));
}
export async function tellHandler(userId) {
  const u = await get(User, userId);
  if (u?.handlerId) await tell(u.handlerId, 'A new agent asks for access', 'Someone registered on ShadowNet and is waiting for your approval. Open the command console and choose Requests.');
}

export async function setStatus(handler, id, action) {
  const u = await get(User, id);
  if (!u) throw fail(404, 'No such account.');
  if (u.role === 'handler') throw fail(403, 'Handler accounts cannot be changed from here.');
  if (u.status === 'burned') throw fail(409, 'This account is already destroyed.');
  if (action === 'approve' || action === 'restore') { u.status = 'active'; await kmm.setKeyStatus(id, 'active'); }
  else if (action === 'suspend') { u.status = 'suspended'; await revokeAll(id); await kmm.setKeyStatus(id, 'suspended'); }
  // BURN: destroying the private keys makes every record of this person
  // unreadable for ever. This is called crypto-shredding.
  else if (action === 'burn') {
    u.status = 'burned';
    // The alias and email become free, so the person can register again.
    u.usernameIdx = blindIndex('username', `burned|${id}`); u.emailIdx = blindIndex('email', `burned|${id}`);
    await revokeAll(id); await kmm.setKeyStatus(id, 'revoked');
  }
  else throw fail(400, 'Unknown action.');
  const waiting = action === 'approve' && u.role === 'operative';
  await put(User, u);
  if (waiting) await tell(id, 'Your access was approved', 'A handler approved your ShadowNet account. You can sign in now.');
  await record(`ACCOUNT ${{ approve: 'APPROVED', restore: 'RESTORED', suspend: 'SUSPENDED', burn: 'BURNED' }[action]}`, `Account ${id.slice(0, 8)} changed by a handler.`, { actor: handler._id, severity: action === 'burn' ? 'high' : 'info' });
}

export async function setPosture(handler, posture) {
  if (!LEVELS.includes(posture)) throw fail(400, 'Unknown posture.');
  await put(Setting, { _id: 'global', posture, at: Date.now(), by: handler._id });
  await record('GLOBAL POSTURE', `Network posture set to ${posture}.`, { actor: handler._id, severity: posture === 'crimson' ? 'high' : 'info' });
}

/* REQUIREMENT 5 + FEATURE 7: mandatory global key rotation, run in the background */
let job = null;
export const jobState = () => job;
export async function rotateEveryone(handler) {
  if (job && !job.done) throw fail(409, 'A rotation is already running.');
  const users = (await list(User)).filter((u) => !u._tampered && u.status === 'active');
  job = { id: randomHex(4), total: users.length, finished: 0, records: 0, skipped: 0, errors: 0, done: false };
  await record('GLOBAL ROTATION', `Rotation started for ${users.length} accounts.`, { actor: handler._id, severity: 'high' });
  const mineJob = job;
  (async () => {
    for (const u of users) {
      try {
        const pairs = await kmm.makePairs(kmm.KINDS);
        const r = await serial(() => kmm.rotate(u._id, pairs));
        mineJob.records += r.records; mineJob.skipped += r.skipped;
      } catch (e) { mineJob.errors++; console.error('Rotation:', e.message); }
      mineJob.finished++;
    }
    mineJob.done = true;
  })();
  return job;
}

/* FEATURE 7: ONE-CLICK FULL DATABASE MAC AUDIT */
export async function scan(handler, trace) {
  const t0 = Date.now(), collections = [], bad = [];
  for (const [name, Model] of Object.entries(ALL)) {
    const rows = await Model.find({}).lean();
    const broken = rows.filter((r) => !intact(Model, r));
    collections.push({ name, rows: rows.length, broken: broken.length });
    for (const r of broken) bad.push({ collection: name, id: r._id });
  }
  const chain = await verifyChain(), total = collections.reduce((n, c) => n + c.rows, 0);
  trace?.('HMAC', `Full audit: ${total} tags recomputed`, { tampered: bad.length, status: bad.length ? 'TAMPERED' : 'VERIFIED' });
  if (bad.length) await raise('INTEGRITY AUDIT FAILED', `${bad.length} of ${total} database rows failed HMAC verification.`, { severity: 'critical', actor: handler._id });
  else { await record('INTEGRITY AUDIT', `All ${total} rows verified.`, { actor: handler._id }); }
  for (const b of bad) forgetTamper(b.id);
  return { total, bad, collections, chain, ms: Date.now() - t0 };
}

const forMe = (h) => ({ $in: [h._id, null] });
export async function alerts(handler) {
  return Promise.all((await list(Alert, { forHandler: forMe(handler) }, { sort: { at: -1 }, limit: 40 })).map(async (a) => ({ id: a._id, at: a.at, type: a.type, severity: a.severity, ack: a.ack, detail: a._tampered ? 'This alert failed its integrity check' : await kmm.elgOpen(a.cipher, a.kid) })));
}
export async function acknowledge(handler, id) {
  for (const a of id === 'all' ? await list(Alert, { forHandler: forMe(handler), ack: false }) : [await get(Alert, id)]) if (a && !a._tampered) { a.ack = true; await put(Alert, a); }
}

/* EXTRA 8  ·  LIVE OPERATIONS GLOBE: stations and signal routes */
export async function overview(user) {
  const who = people(), stations = {}, handler = user.role === 'handler';
  for (const u of await list(User, { status: 'active' })) {
    if (u._tampered) continue;
    const p = await who(u._id);
    if (!SECTORS[p.sector]) continue;
    const s = (stations[p.sector] ??= { sector: p.sector, at: SECTORS[p.sector], agents: 0, threat: 'green', names: [] });
    s.agents++;
    if (handler) { s.threat = worst(s.threat, p.threat); s.names.push(p.codename); }
  }
  const routes = [];
  for (const d of await list(Dispatch, { audience: 'network' }, { limit: 8 })) {
    if (d._tampered) continue;
    const a = await who(d.authorId), h = a?.handlerId && await who(a.handlerId);
    if (SECTORS[a?.sector] && SECTORS[h?.sector] && a.sector !== h.sector) routes.push({ from: SECTORS[a.sector], to: SECTORS[h.sector] });
  }
  const own = await readThreat(user), posture = worst(await globalPosture(), own);
  // People who wait for approval, newest first.
  let requests = null;
  if (handler) { const wait = (await list(User, { status: 'pending' })).filter((u) => !u._tampered); requests = { count: wait.length, id: wait[0]?._id ?? null, name: wait[0] ? (await who(wait[0]._id)).codename : null, sector: wait[0] ? (await who(wait[0]._id)).sector : null }; }
  return { posture, own, requests, flash: await findFlash(user, who, posture), global: await globalPosture(), stations: Object.values(stations), routes, unread: handler ? await Alert.countDocuments({ ack: false, forHandler: forMe(user) }) : 0 };
}
export async function contacts(user) {
  const who = people();
  return (await Promise.all((await list(User, { status: 'active' })).filter((u) => !u._tampered && u._id !== user._id).map((u) => who(u._id)))).map(({ id, codename, sector, role }) => ({ id, codename, sector, role }));
}
