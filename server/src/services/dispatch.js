/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 6  ·  CREATE, VIEW AND EDIT POSTS ("DISPATCHES")            ║
   ║  Encrypted with ElGamal before saving, decrypted only for a person who   ║
   ║  is allowed to read it, and only after its MAC has been checked.         ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import * as C from '../../../shared/crypto/index.js';
import { MASKS, MAX_VOICE, PLACES } from '../../../shared/voices.js';
import { record } from '../audit.js';
import * as kmm from '../kmm.js';
import { fail } from '../lock.js';
import { Attachment, Dispatch, Mission, User } from '../models.js';
import { can } from '../rbac.js';
import { get, laneTag, list, put } from '../vault.js';
import { globalPosture, readThreat, worst } from './dossier.js';

const AUDIENCES = ['network', 'handler', 'direct', 'self'];
const PRIORITIES = ['routine', 'urgent', 'flash'];
const TIMERS = [0, 60, 300, 3600, 86400]; // seconds

// Loads the people needed for access checks and remembers them for one request.
export function people() {
  const seen = new Map();
  return (id) => {
    if (!seen.has(id)) seen.set(id, (async () => {
      try {
        const u = await get(User, id);
        if (!u) return null;
        const names = await kmm.rsaOpen(u.enc, u.rsaKid, ['codename', 'sector']);
        return { id, role: u.role, status: u.status, handlerId: u.handlerId, ...names, threat: await readThreat(u) };
      } catch { return { id, codename: 'Sealed identity', sector: null, threat: 'green', handlerId: null, role: 'operative' }; }
    })());
    return seen.get(id);
  };
}

/* FEATURE 5 (continued): Crimson hides non-essential dispatches. This works both
   ways: a Crimson reader sees only essential traffic, and a Crimson author's
   non-essential dispatches disappear for everybody except their own handler. */
function visible(viewer, posture, d, author) {
  if (d.authorId === viewer._id) return true;
  if (d.goneFor.includes(viewer._id)) return false; // this person burned their own copy
  const addressed = d.audience === 'network' || (d.audience === 'direct' && d.recipientId === viewer._id) || (d.audience === 'handler' && author?.handlerId === viewer._id);
  if (!addressed) return false;
  if (d.essential || d.status === 'burned') return true;
  return posture !== 'crimson' && (author?.threat !== 'crimson' || author?.handlerId === viewer._id);
}

const spent = (d) => (d.expiresAt && d.expiresAt <= Date.now() ? 'Timer ran out' : d.maxReads && d.reads >= d.maxReads ? 'Read limit reached' : null);

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 1  ·  BURN AFTER READING AND SELF-DESTRUCT                      ║
   ║  The ciphertext, signature and old HMAC tag are erased. A burn receipt   ║
   ║  takes their place: it proves WHAT was destroyed without showing it.     ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
export async function burn(d, reason, trace) {
  const receipt = { burnedAt: Date.now(), reason, cipherHash: C.sha256Hex(C.canonical(d.cipher)), oldTag: C.sha256Hex(d.mac), reads: d.reads };
  receipt.proof = await sealReceipt(receipt);
  Object.assign(d, { status: 'burned', cipher: null, sig: null, kid: null, photo: false, prio: null, receipt, updatedAt: Date.now() });
  await put(Dispatch, d, trace);
  await Attachment.deleteOne({ _id: d._id }); // the photo is destroyed too
  // Replies often repeat what the message said, so the whole conversation burns.
  if (!d.threadId) for (const r of await list(Dispatch, { threadId: d._id, status: 'live' })) if (!r._tampered) await burn(r, 'Conversation burned');
  trace?.('BURN', 'Ciphertext and tag erased, receipt signed', { 'hash of destroyed ciphertext': receipt.cipherHash, reason });
  await record('DISPATCH BURNED', `Dispatch ${d._id.slice(0, 8)} destroyed. Reason: ${reason}.`, { actor: d.authorId });
}
async function sealReceipt(r) {
  const { kid } = await kmm.active(kmm.SYSTEM, 'ECC');
  return C.ecdsaSign(C.canonical(r), await kmm.privateById(kid));
}
export async function burnExpired() {
  for (const d of await list(Dispatch, { status: 'live', expiresAt: { $gt: 0, $lte: Date.now() } })) {
    const now = d._tampered ? null : await get(Dispatch, d._id);
    if (now?.status === 'live') await burn(now, 'Timer ran out');
  }
}

const summary = (d, who, viewer) => ({
  id: d._id, author: who && { codename: who.codename, sector: who.sector }, mine: d.authorId === viewer._id, audience: d.audience, essential: d.essential, theme: d.theme,
  createdAt: d.createdAt, updatedAt: d.updatedAt, edits: d.edits, status: d.status, receipt: d.receipt, maxReads: d.maxReads, reads: d.reads, expiresAt: d.expiresAt, tag: d.mac, photo: !!d.photo, voice: !!d.voice, seen: d.readers.length,
  unread: d.status === 'live' && d.authorId !== viewer._id && !d.readers.some((r) => r.id === viewer._id),
});

export async function feed(viewer, trace) {
  const who = people(), posture = worst(await globalPosture(), await readThreat(viewer)), out = [];
  let hidden = 0;
  const rows = await list(Dispatch, {}, { limit: 250 }), replies = {};
  for (const r of rows) if (r.threadId && !r._tampered && r.status === 'live') (replies[r.threadId] ??= []).push(r);
  for (const d of rows) {
    if (d.threadId && !d._tampered) continue; // replies are shown inside their conversation
    if (d._tampered) { out.push({ id: d._id, status: 'tampered', createdAt: d.createdAt, tag: d.mac }); continue; }
    const author = await who(d.authorId);
    if (!visible(viewer, posture, d, author)) { if (d.audience === 'network' && d.status === 'live' && !d.goneFor.includes(viewer._id)) hidden++; continue; }
    const row = summary(d, author, viewer), mineToSee = [];
    for (const r of replies[d._id] ?? []) if (visible(viewer, posture, r, await who(r.authorId))) mineToSee.push(r);
    row.replies = mineToSee.length;
    row.unreadReplies = mineToSee.filter((r) => r.authorId !== viewer._id && !r.readers.some((x) => x.id === viewer._id)).length;
    row.lastAt = Math.max(d.createdAt, ...mineToSee.map((r) => r.createdAt));
    if (d.status === 'live' && !spent(d)) {
      // For a burning dispatch even the title stays closed until it is opened.
      try {
        const c = await kmm.elgOpen(d.cipher, d.kid);
        Object.assign(row, { title: d.maxReads && !row.mine ? null : c.title, priority: c.priority, mission: d.maxReads && !row.mine ? null : c.mission });
      } catch { row.title = 'Author keys are suspended'; row.locked = true; }
    }
    out.push(row);
  }
  trace?.('HMAC', `Feed loaded, ${out.length} dispatch rows checked`, { tampered: out.filter((r) => r.status === 'tampered').length, status: out.some((r) => r.status === 'tampered') ? 'TAMPERED' : 'VERIFIED' });
  out.sort((a, b) => (b.lastAt ?? b.createdAt) - (a.lastAt ?? a.createdAt));
  return { posture, hidden, dispatches: out };
}

/* EXTRA 22: a voice message is a dispatch with the recipe of a false voice. It is
   inside the ElGamal ciphertext and covered by the ECDSA seal, like the text. */
function cleanVoice(v, body) {
  if (!v) return null;
  const pitch = +v.pitch, rate = +v.rate;
  if (!MASKS[v.mask] || !PLACES[v.place] || !(pitch >= 0 && pitch <= 2) || !(rate >= 0.5 && rate <= 1.6)) throw fail(400, 'Choose a mask for the voice.');
  if (body.length > MAX_VOICE) throw fail(400, `A voice message can have ${MAX_VOICE} letters.`);
  return { mask: v.mask, place: v.place, pitch, rate };
}
function clean(input) {
  const title = String(input.title ?? '').trim().slice(0, 120), body = String(input.body ?? '').trim().slice(0, 4000);
  if (!title || !body) throw fail(400, 'A dispatch needs a subject and a message.');
  const audience = AUDIENCES.includes(input.audience) ? input.audience : 'network';
  const maxReads = Math.min(50, Math.max(0, Math.floor(+input.maxReads || 0)));
  const timer = TIMERS.includes(+input.timer) ? +input.timer : 0;
  const priority = PRIORITIES.includes(input.priority) ? input.priority : 'routine';
  // A Flash message must always get through, so it counts as essential.
  return { content: { title, body, priority, mission: null, photo: null, voice: cleanVoice(input.voice, body) }, audience, maxReads, timer, essential: !!input.essential || priority === 'flash', theme: C.THEMES[input.theme] ? input.theme : 'cargo' };
}

// Links a dispatch to a mission. The name comes from the database, not from the browser.
async function missionLink(id) {
  if (!id) return null;
  const row = await get(Mission, String(id));
  if (!row) throw fail(400, 'That mission does not exist.');
  const { name, sector } = await kmm.elgOpen(row.cipher, row.kid);
  return { id: row._id, name, sector };
}

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 11  ·  ENCRYPTED PHOTO ATTACHMENTS                                ║
   ║  The picture itself goes through ElGamal, 240 bytes per block. Its       ║
   ║  SHA-256 hash is inside the signed message, so nobody can swap it.       ║
   ║  The browser shrinks it first, which also removes hidden GPS data.       ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
const MAX_PHOTO = 20000; // bytes. Public-key encryption is slow for large files.
async function savePhoto(d, base64, userId, trace) {
  let bytes; try { bytes = Uint8Array.from(atob(String(base64)), (c) => c.charCodeAt(0)); } catch { throw fail(400, 'The photo could not be read.'); }
  if (bytes.length > MAX_PHOTO) throw fail(413, 'The photo is too large.');
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw fail(400, 'Only JPEG photos can be attached.');
  await put(Attachment, { _id: d._id, authorId: userId, size: bytes.length, createdAt: Date.now(), ...(await kmm.elgSealBytes(userId, bytes, trace, `photo, ${bytes.length} bytes`)) }, trace);
  d.photo = true;
  return C.sha256Hex(bytes);
}
async function readPhoto(d, hash) {
  if (!hash) return null;
  try {
    const row = await get(Attachment, d._id), bytes = await kmm.elgOpenBytes(row.cipher, row.kid);
    return C.sha256Hex(bytes) === hash ? { data: btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')) } : { locked: true };
  } catch { return { locked: true }; }
}

async function encryptInto(d, content, userId, trace) {
  // The priority is encrypted with the message. This keyed tag lets the server
  // find Flash messages quickly, but means nothing to a database thief.
  d.prio = laneTag(d._id, content.priority);
  // >>> REQUIREMENT 6 + 10: posts use ElGamal, profiles use RSA <<<
  Object.assign(d, await kmm.elgSeal(userId, content, trace, 'dispatch'));
  // EXTRA 6: the author's ECDSA seal
  const { kid } = await kmm.active(userId, 'ECC');
  d.sig = { kid, ...C.ecdsaSign(kmm.sealText(d, content), await kmm.privateById(kid), trace) };
}

export async function create(user, input, trace) {
  if (input.replyTo) return reply(user, input, trace);
  const { content, audience, maxReads, timer, essential, theme } = clean(input);
  let recipientId = null;
  if (audience === 'direct') {
    const to = await get(User, String(input.recipientId ?? ''));
    if (!to || to.status !== 'active' || to._id === user._id) throw fail(400, 'Choose who should receive this dispatch.');
    recipientId = to._id;
  }
  const now = Date.now();
  const d = { _id: C.randomHex(8), authorId: user._id, audience, recipientId, essential, theme, maxReads, reads: 0, readers: [], expiresAt: timer ? now + timer * 1000 : 0, status: 'live', receipt: null, createdAt: now, updatedAt: now, edits: 0, threadId: null, photo: false, voice: !!content.voice, goneFor: [] };
  content.mission = await missionLink(input.missionId);
  if (input.photo) content.photo = await savePhoto(d, input.photo, user._id, trace);
  await encryptInto(d, content, user._id, trace);
  await put(Dispatch, d, trace);
  await record('DISPATCH SENT', `Dispatch ${d._id.slice(0, 8)} encrypted and stored.`, { actor: user._id });
  return { id: d._id };
}

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 12  ·  SECRET CONVERSATIONS (replies) AND READ RECEIPTS           ║
   ║  A reply can never reach more people than the first message, and it      ║
   ║  burns together with it.                                                 ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
async function reply(user, input, trace) {
  const { d: root } = await load(user, String(input.replyTo), trace), body = String(input.body ?? '').trim().slice(0, 2000);
  if (!body) throw fail(400, 'Write a reply first.');
  if (root.threadId || root.audience === 'self') throw fail(400, 'You cannot reply here.');
  if (root.status !== 'live') throw fail(410, 'This conversation was destroyed.');
  const mine = root.authorId === user._id, now = Date.now();
  let audience = root.audience, recipientId = null;
  if (audience === 'direct') recipientId = mine ? root.recipientId : root.authorId;
  else if (audience === 'handler' && !mine) { audience = 'direct'; recipientId = root.authorId; }
  const d = { _id: C.randomHex(8), authorId: user._id, audience, recipientId, essential: root.essential, theme: root.theme, maxReads: 0, reads: 0, readers: [], expiresAt: root.expiresAt, status: 'live', receipt: null, createdAt: now, updatedAt: now, edits: 0, threadId: root._id, photo: false, goneFor: [] };
  await encryptInto(d, { title: '', body, priority: 'routine', mission: null, photo: null }, user._id, trace);
  await put(Dispatch, d, trace);
  await record('REPLY SENT', `Reply ${d._id.slice(0, 8)} encrypted and stored.`, { actor: user._id });
  return { id: d._id };
}

const markRead = (d, user) => { if (d.authorId === user._id || d.readers.some((r) => r.id === user._id)) return false; d.readers.push({ id: user._id, at: Date.now() }); return true; };

// The replies of one conversation, and for the author: who opened it and when.
export async function thread(user, id, trace) {
  const { d } = await load(user, id, trace);
  if (d.status !== 'live') return { replies: [], receipts: null };
  const who = people(), posture = worst(await globalPosture(), await readThreat(user)), replies = [];
  for (const r of await list(Dispatch, { threadId: d._id, status: 'live' }, { sort: { createdAt: 1 } })) {
    if (r._tampered) { replies.push({ id: r._id, tampered: true }); continue; }
    const author = await who(r.authorId);
    if (!visible(user, posture, r, author)) continue;
    const content = await kmm.elgOpen(r.cipher, r.kid).catch(() => null);
    if (!content) { replies.push({ id: r._id, author: author.codename, locked: true, createdAt: r.createdAt }); continue; }
    if (markRead(r, user)) await put(Dispatch, r);
    replies.push({ id: r._id, author: author.codename, mine: r.authorId === user._id, createdAt: r.createdAt, body: content.body, seal: C.ecdsaVerify(kmm.sealText(r, content), r.sig, await kmm.publicById(r.sig.kid)), seen: r.authorId === user._id ? r.readers.length : null });
  }
  const receipts = d.authorId === user._id ? await Promise.all(d.readers.map(async (r) => ({ codename: (await who(r.id))?.codename ?? 'Unknown', at: r.at }))) : null;
  return { replies, receipts };
}

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 13  ·  FLASH PRIORITY                                             ║
   ║  Finds the newest unread Flash message for this person. No decryption is ║
   ║  needed until one is found, because the priority has a keyed tag.        ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
export async function findFlash(user, who, posture) {
  for (const d of await list(Dispatch, { status: 'live', createdAt: { $gt: Date.now() - 86400e3 } })) {
    if (d._tampered || d.prio !== laneTag(d._id, 'flash') || d.authorId === user._id || spent(d) || d.readers.some((r) => r.id === user._id)) continue;
    const author = await who(d.authorId);
    if (!visible(user, posture, d, author)) continue;
    const content = d.maxReads ? null : await kmm.elgOpen(d.cipher, d.kid).catch(() => null);
    return { id: d._id, from: author.codename, sector: author.sector, title: content?.title ?? 'Sealed message', voice: !!d.voice, at: d.createdAt };
  }
  return null;
}

async function load(user, id, trace) {
  const d = await get(Dispatch, id, trace);
  const author = d && await people()(d.authorId);
  const posture = worst(await globalPosture(), await readThreat(user));
  if (!d || !visible(user, posture, d, author)) throw fail(404, 'This dispatch does not exist or is not available to you.');
  if (d.status === 'live' && spent(d)) await burn(d, spent(d), trace);
  return { d, author };
}

// VIEW. Opening counts as one read when the reader is not the author.
export async function open(user, id, trace) {
  const { d, author } = await load(user, id, trace);
  if (d.status === 'burned') return summary(d, author, user);
  const content = await kmm.elgOpen(d.cipher, d.kid);
  trace?.('ElGamal', 'Dispatch decrypted: m = b·(a^x)^-1 mod p', { blocks: d.cipher.length, a: d.cipher[0].a, b: d.cipher[0].b });
  const sealOk = C.ecdsaVerify(kmm.sealText(d, content), d.sig, await kmm.publicById(d.sig.kid));
  trace?.('ECC', 'Author seal checked', { r: d.sig.r, s: d.sig.s, status: sealOk ? 'VERIFIED' : 'INVALID' });
  const photo = await readPhoto(d, content.photo);
  if (d.authorId !== user._id) {
    d.reads++; markRead(d, user);
    await put(Dispatch, d, trace);
  }
  const view = { ...summary(d, author, user), ...content, photo, cipher: d.cipher, seal: { ok: sealOk, r: d.sig.r, s: d.sig.s } };
  if (spent(d)) { await burn(d, spent(d), trace); view.burning = true; } // last allowed read
  return view;
}

export async function edit(user, id, input, trace) {
  const { d } = await load(user, id, trace);
  if (d.authorId !== user._id) throw fail(403, 'Only the author can edit a dispatch.');
  if (d.status === 'burned') throw fail(410, 'This dispatch was already destroyed.');
  const { content, essential, theme } = clean(input);
  if (d.threadId) throw fail(400, 'Replies cannot be edited.');
  if (d.voice) throw fail(400, 'A voice message cannot be edited. Crack it and send a new one.');
  // The photo stays unless the author sends a new one or removes it (null).
  const before = await kmm.elgOpen(d.cipher, d.kid);
  content.photo = before.photo;
  if (input.photo === null) { content.photo = null; d.photo = false; await Attachment.deleteOne({ _id: d._id }); }
  else if (typeof input.photo === 'string') content.photo = await savePhoto(d, input.photo, user._id, trace);
  content.mission = input.missionId === undefined ? before.mission : await missionLink(input.missionId);
  Object.assign(d, { essential, theme, updatedAt: Date.now(), edits: d.edits + 1 });
  await encryptInto(d, content, user._id, trace);
  await put(Dispatch, d, trace);
  await record('DISPATCH EDITED', `Dispatch ${d._id.slice(0, 8)} encrypted again with new random values.`, { actor: user._id });
}

// FEATURE 1 (continued): a reader burns only THEIR OWN copy. The server never
// gives them this dispatch again, but the author and other readers keep it.
export async function burnMine(user, id, trace) {
  const { d } = await load(user, id, trace);
  if (d.authorId === user._id) throw fail(400, 'This is your own dispatch. Burn it for everyone instead.');
  d.goneFor.push(user._id);
  await put(Dispatch, d, trace);
  await record('COPY BURNED', `A reader burned their copy of dispatch ${d._id.slice(0, 8)}.`, { actor: user._id });
}

export async function destroy(user, id, trace) {
  const { d } = await load(user, id, trace);
  if (d.authorId !== user._id && !can(user, 'dispatch.purge')) throw fail(403, 'Only the author or a handler can burn this dispatch.');
  if (d.status === 'live') await burn(d, `${d.voice ? 'Cracked' : 'Burned'} by ${d.authorId === user._id ? 'the author' : 'a handler'}`, trace);
  return { receipt: d.receipt };
}
