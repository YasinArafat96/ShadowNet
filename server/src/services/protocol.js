/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 1  ·  SPLIT-KEY DIRECTIVES (the "two-man rule")                   ║
   ║  An order is encrypted to a new ElGamal key. That private key is then    ║
   ║  split with Shamir and thrown away. Each holder gets one share, locked   ║
   ║  with their RSA key. The order opens only when k holders turn their key. ║
   ║                                                                          ║
   ║  TYPE 1, STANDARD:  holders turn their keys at any time before the       ║
   ║                     deadline.                                            ║
   ║  TYPE 2, URGENT:    the first key starts a short countdown. All needed   ║
   ║                     keys must follow in time, or every key springs back. ║
   ║                                                                          ║
   ║  Handlers seal orders. EXTRA 16: operatives can ask for a decision and   ║
   ║  choose the agents who must turn their keys with them.                   ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import * as C from '../../../shared/crypto/index.js';
import { raise, record } from '../audit.js';
import * as kmm from '../kmm.js';
import { fail } from '../lock.js';
import { Protocol, User } from '../models.js';
import { get, list, put } from '../vault.js';
import { people } from './dispatch.js';

const HOUR = 3600e3;
const WINDOWS = [30e3, 60e3, 180e3], LIMITS = [HOUR, 24 * HOUR, 72 * HOUR, 168 * HOUR];
const systemPub = async () => (await kmm.active(kmm.SYSTEM, 'ELGAMAL')).pub;
const systemKey = async () => kmm.privateById((await kmm.active(kmm.SYSTEM, 'ELGAMAL')).kid);
const turnedOf = (p) => p.shares.filter((s) => s.turnedAt);
const windowEnd = (p) => (p.type === 'urgent' && p.startedAt ? p.startedAt + p.windowMs : null);

export async function create(user, input, trace) {
  const request = user.role !== 'handler';
  const title = String(input.title ?? '').trim().slice(0, 80), reason = String(input.reason ?? '').trim().slice(0, 600);
  let order = String(input.order ?? '').trim().slice(0, 2000);
  const ids = [...new Set([...(request ? [user._id] : []), ...(Array.isArray(input.holders) ? input.holders.map(String) : [])])], n = ids.length, k = Math.floor(+input.k), type = input.type === 'urgent' ? 'urgent' : 'standard';
  if (!title) throw fail(400, request ? 'Write the decision you want.' : 'Give the directive a name.');
  if (request && !reason) throw fail(400, 'Explain why. The other agents read this before they decide.');
  if (!request && !order) throw fail(400, 'Write the order.');
  order ||= `Approved: ${title}`;
  if (n < 2 || n > 8 || !(k >= 2 && k <= n)) throw fail(400, 'Choose 2 to 8 key holders in total, and require at least 2 keys.');
  const windowMs = type === 'urgent' ? +input.windowMs : null, limit = +input.limitMs;
  if (type === 'urgent' && !WINDOWS.includes(windowMs)) throw fail(400, 'Choose how fast the keys must follow each other.');
  if (!LIMITS.includes(limit)) throw fail(400, 'Choose when the directive expires.');

  const temp = C.elgamalGenerate(trace), shares = C.splitSecret(temp.priv.x, k, n), held = [];
  trace?.('SHAMIR', `Private key split into ${n} shares, ${k} needed`, { 'share 1': shares[0] });
  for (const [i, id] of ids.entries()) {
    const u = await get(User, id);
    if (u?.status !== 'active') throw fail(400, 'Every key holder must be an active account.');
    const { kid, pub } = await kmm.active(id, 'RSA');
    held.push({ userId: id, kid, enc: C.rsaEncrypt(shares[i], pub), turnedAt: null, open: null, refusedAt: null, reason: null, ack: null });
  }
  const label = await kmm.elgSeal(kmm.SYSTEM, { title, reason }), now = Date.now();
  const p = { _id: C.randomHex(8), type, request, createdBy: user._id, handlerId: request ? user.handlerId : user._id, createdAt: now, deadline: now + limit, windowMs, startedAt: null, slips: 0, k, n, kid: label.kid, cipher: { title: label.cipher, order: C.elgamalEncrypt(order, temp.pub, trace, 'directive') }, y: C.bigToHex(temp.pub.y), shares: held, status: 'sealed', closedAt: null, orderHash: null };
  await put(Protocol, p, trace);
  await record(request ? 'DECISION REQUESTED' : 'DIRECTIVE SEALED', `${type === 'urgent' ? 'Urgent' : 'Standard'} split-key directive: ${k} of ${n} keys required.`, { actor: user._id });
  return { id: p._id };
}

// Too few shares tell nothing. With k shares, Lagrange interpolation gives the key.
const rebuild = async (p) => { const key = await systemKey(); return C.joinShares(turnedOf(p).slice(0, p.k).map((s) => C.elgamalDecrypt(s.open, key))); };

// The sealed order and every share are erased. Nobody can open it any more.
function destroy(p, status) {
  Object.assign(p, { status, closedAt: Date.now(), startedAt: null });
  p.cipher.order = null;
  for (const s of p.shares) { s.enc = null; s.open = null; }
}
// URGENT TYPE: the time ran out, so every key goes back to the start.
async function springBack(p) {
  for (const s of p.shares) { s.turnedAt = null; s.open = null; }
  p.startedAt = null; p.slips++;
  await record('KEYS SPRANG BACK', 'Not enough keys were turned in time. All keys were reset.', { actor: p.createdBy });
}
const late = (p) => p.status === 'sealed' && windowEnd(p) && windowEnd(p) <= Date.now();

async function mineOf(user, id, trace) {
  const p = await get(Protocol, String(id), trace), s = p?.shares.find((x) => x.userId === user._id);
  if (!s) throw fail(404, 'You do not hold a key for this directive.');
  return { p, s };
}
const stillSealed = (p) => { if (p.status !== 'sealed') throw fail(410, 'This directive is already closed.'); if (p.deadline <= Date.now()) throw fail(410, 'This directive has expired.'); };

// The holder's RSA key opens the share. It then waits under the system key.
export async function turn(user, id, trace) {
  const { p, s } = await mineOf(user, id, trace);
  stillSealed(p);
  if (late(p)) await springBack(p);
  if (s.turnedAt) throw fail(409, 'You already turned your key.');
  if (s.refusedAt) throw fail(409, 'You refused this directive.');
  const share = C.rsaDecrypt(s.enc, await kmm.privateById(s.kid));
  s.open = C.elgamalEncrypt(share, await systemPub());
  s.turnedAt = Date.now();
  if (p.type === 'urgent' && !p.startedAt) p.startedAt = s.turnedAt; // the countdown starts
  const turned = turnedOf(p).length;
  trace?.('SHAMIR', `Key ${turned} of ${p.k} turned`, { share });
  if (turned >= p.k) {
    const x = await rebuild(p);
    p.orderHash = C.sha256Hex(C.elgamalDecrypt(p.cipher.order, { x }));
    p.status = 'open'; p.closedAt = Date.now();
    trace?.('SHAMIR', 'Private key rebuilt with Lagrange interpolation', { 'private x': x, status: 'VERIFIED' });
    await raise(p.request ? 'DECISION APPROVED' : 'DIRECTIVE OPENED', `${turned} key holders turned their keys. The sealed ${p.request ? 'decision' : 'order'} is now open.`, { actor: user._id, forHandler: p.handlerId });
  } else await record('KEY TURNED', `Key ${turned} of ${p.k} was turned.`, { actor: user._id });
  await put(Protocol, p, trace);
}

export async function refuse(user, id, reason, trace) {
  const { p, s } = await mineOf(user, id, trace), text = String(reason ?? '').trim().slice(0, 300);
  stillSealed(p);
  if (s.turnedAt && !late(p)) throw fail(409, 'You already turned your key.');
  if (s.refusedAt) throw fail(409, 'You already refused.');
  if (!text) throw fail(400, 'Give a short reason.');
  s.refusedAt = Date.now(); s.enc = null;
  s.reason = C.elgamalEncrypt(text, await systemPub());
  await record('KEY REFUSED', 'A key holder refused a directive.', { actor: user._id });
  if (p.shares.filter((x) => !x.refusedAt).length < p.k) { destroy(p, 'refused'); await raise('DIRECTIVE REFUSED', 'Too many key holders refused. The directive was destroyed.', { actor: user._id, forHandler: p.handlerId }); }
  await put(Protocol, p, trace);
}

export async function cancel(user, id, trace) {
  const p = await get(Protocol, String(id), trace);
  if (!p || (p.createdBy !== user._id && p.handlerId !== user._id)) throw fail(404, 'You cannot cancel this directive.');
  stillSealed(p);
  destroy(p, 'cancelled');
  await put(Protocol, p, trace);
  await record('DIRECTIVE CANCELLED', 'A directive was withdrawn and destroyed.', { actor: user._id });
}

/* EXTRA 16 (continued): each holder signs the opened order with ECDSA. This
   proves who has seen exactly this text (through its SHA-256 hash). */
const ackText = (p, userId, at) => C.canonical({ directive: p._id, order: p.orderHash, by: userId, at });
export async function acknowledge(user, id, trace) {
  const { p, s } = await mineOf(user, id, trace);
  if (p.status !== 'open') throw fail(409, 'There is no open order to confirm.');
  if (s.ack) throw fail(409, 'You already confirmed this order.');
  const { kid } = await kmm.active(user._id, 'ECC'), at = Date.now();
  s.ack = { at, kid, ...C.ecdsaSign(ackText(p, user._id, at), await kmm.privateById(kid), trace) };
  await put(Protocol, p, trace);
  await record('ORDER CONFIRMED', 'A key holder signed the opened order.', { actor: user._id });
}

// Called every few seconds: expired directives are destroyed, late keys go back.
export async function sweepDirectives() {
  for (const p of await list(Protocol, { status: 'sealed' })) {
    if (p._tampered) continue;
    if (p.deadline <= Date.now()) { destroy(p, 'expired'); await record('DIRECTIVE EXPIRED', 'Nobody opened it in time. It was destroyed.', { actor: p.createdBy }); await put(Protocol, p); }
    else if (late(p)) { await springBack(p); await put(Protocol, p); }
  }
}

/* LIVE ROLL CALL: who has the page open, and who is holding a key right now.
   Kept in memory only. It is never written to the database. */
const live = new Map();
export const touch = (userId, holding = null) => live.set(userId, { at: Date.now(), holding });
export async function rollCall(user, holding) {
  touch(user._id, typeof holding === 'string' ? holding : null);
  const now = Date.now(), out = {};
  for (const p of await list(Protocol)) {
    if (p._tampered || !(p.shares.some((s) => s.userId === user._id) || p.createdBy === user._id || p.handlerId === user._id)) continue;
    out[p._id] = { rev: p.mac, here: p.shares.filter((s) => now - (live.get(s.userId)?.at ?? 0) < 7000).map((s) => s.userId), holding: p.shares.filter((s) => { const l = live.get(s.userId); return l?.holding === p._id && now - l.at < 4000; }).map((s) => s.userId) };
  }
  return out;
}

export async function mine(user) {
  const who = people(), out = [];
  for (const p of await list(Protocol)) {
    if (p._tampered) { if (user.role === 'handler') out.push({ id: p._id, tampered: true }); continue; }
    const own = p.shares.find((s) => s.userId === user._id), maker = p.createdBy === user._id, boss = p.handlerId === user._id;
    if (!own && !maker && !boss) continue;
    const reset = late(p), { title, reason } = await kmm.elgOpen(p.cipher.title, p.kid), key = await systemKey();
    const holders = await Promise.all(p.shares.map(async (s) => { const u = await who(s.userId); return { id: s.userId, codename: u?.codename ?? 'Unknown', sector: u?.sector, turned: !!s.turnedAt && !reset, refused: !!s.refusedAt, reason: s.reason ? C.elgamalDecrypt(s.reason, key) : null, confirmed: s.ack ? { at: s.ack.at, ok: C.ecdsaVerify(ackText(p, s.userId, s.ack.at), s.ack, await kmm.publicById(s.ack.kid)) } : null }; }));
    out.push({
      id: p._id, rev: p.mac, type: p.type, request: p.request, title, reason, k: p.k, n: p.n, status: p.status, createdAt: p.createdAt, closedAt: p.closedAt, deadline: p.deadline, windowMs: p.windowMs, windowEnds: reset ? null : windowEnd(p), slips: p.slips + (reset ? 1 : 0),
      by: (await who(p.createdBy))?.codename ?? 'Unknown', canCancel: maker || boss, me: own ? user._id : null, holders,
      order: p.status === 'open' && (own || maker) ? C.elgamalDecrypt(p.cipher.order, { x: await rebuild(p) }) : null, cipher: p.cipher.order?.[0].b.slice(0, 96) ?? null,
    });
  }
  return out;
}

// Small summary for every page: directives that still need my key.
export async function waiting(user) {
  let count = 0, urgent = null;
  for (const p of await list(Protocol, { status: 'sealed' })) {
    const s = !p._tampered && p.deadline > Date.now() && p.shares.find((x) => x.userId === user._id);
    if (!s || s.refusedAt || (s.turnedAt && !late(p))) continue;
    count++;
    if (p.type === 'urgent' && !(urgent && !p.startedAt)) urgent = { id: p._id, title: (await kmm.elgOpen(p.cipher.title, p.kid)).title, k: p.k, turned: late(p) ? 0 : turnedOf(p).length, windowEnds: late(p) ? null : windowEnd(p) };
  }
  return { directives: count, urgent };
}
