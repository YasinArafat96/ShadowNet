/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 18  ·  PICTURE DROPS                                              ║
   ║  An agent leaves a picture at a place in a city. Only the chosen agent   ║
   ║  can collect it. The server never learns the message or the passphrase.  ║
   ║  Stored:  meta    city, place and note          ElGamal, author's key    ║
   ║           cover   the picture without the bits  ElGamal, author's key    ║
   ║           film    the hidden bits. They are already ElGamal ciphertext,  ║
   ║                   made in the browser with the passphrase.               ║
   ║  The collector's browser puts cover and film together again.             ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import * as C from '../../../shared/crypto/index.js';
import { CITIES } from '../../../shared/cities.js';
import { record } from '../audit.js';
import * as kmm from '../kmm.js';
import { fail } from '../lock.js';
import { Drop, DropFilm, KeyPair, User } from '../models.js';
import { get, list, put } from '../vault.js';
import { people } from './dispatch.js';

const HOURS = [1, 6, 24, 72], SCENES = ['harbour', 'skyline', 'desert', 'station', 'train'];
const hash = (v) => C.sha256Hex(typeof v === 'string' ? v : C.canonical(v));
const signed = (d, meta) => C.canonical({ use: 'picture drop', id: d._id, author: d.authorId, to: d.recipientId, once: d.once, expiresAt: d.expiresAt, hashes: d.hashes, meta });
const need = (ok, message) => { if (!ok) throw fail(400, message); };

function cleanCover(c) {
  const seed = Math.floor(+c?.seed), w = Math.floor(+c?.w), h = Math.floor(+c?.h);
  need(seed >= 0 && seed < 2 ** 32 && w >= 200 && h >= 200 && w * h <= 420000, 'This picture cannot be used.');
  if (SCENES.includes(c.scene)) return { scene: c.scene, seed, w, h };
  need(typeof c.jpeg === 'string' && c.jpeg.length < 56000 && /^\/9j[A-Za-z0-9+/]+=*$/.test(c.jpeg), 'This picture cannot be used.');
  return { jpeg: c.jpeg, seed, w, h };
}

export async function leave(user, input, trace) {
  const to = await get(User, String(input.to ?? ''));
  need(to && to.status === 'active' && to._id !== user._id, 'Choose who should collect the picture.');
  const spot = CITIES[input.sector]?.places[input.place];
  need(spot, 'Choose a place in the city.');
  need(HOURS.includes(+input.hours), 'Choose how long the picture waits.');
  need(typeof input.film === 'string' && input.film.length < 340000 && /^[A-Za-z0-9+/]+=*$/.test(input.film), 'Hide a message in the picture first.');
  const cover = cleanCover(input.cover), now = Date.now(), meta = { sector: input.sector, place: spot[0], x: spot[1], y: spot[2], note: String(input.note ?? '').trim().slice(0, 140) };
  const _id = C.randomHex(8), sealed = await kmm.elgSeal(user._id, cover, trace, 'cover picture');
  const d = { _id, authorId: user._id, recipientId: to._id, once: !!input.once, status: 'waiting', createdAt: now, expiresAt: now + input.hours * 3600e3, collectedAt: 0, closedAt: 0, receipt: null, hashes: { cover: hash(cover), film: hash(input.film) }, ...(await kmm.elgSeal(user._id, meta, trace, 'drop location')) };
  // EXTRA 6: the author's ECDSA seal covers the place, the cover and the film
  const { kid } = await kmm.active(user._id, 'ECC');
  d.sig = { kid, ...C.ecdsaSign(signed(d, meta), await kmm.privateById(kid), trace) };
  await put(DropFilm, { _id, authorId: user._id, ...sealed, film: input.film, createdAt: now }, trace);
  await put(Drop, d, trace);
  await record('PICTURE LEFT', `Picture drop ${_id} is waiting to be collected.`, { actor: user._id });
  return { id: _id };
}

async function close(d, status, reason) {
  const film = await get(DropFilm, d._id).catch(() => null);
  // The picture is erased. The receipt proves WHAT was destroyed.
  await DropFilm.deleteOne({ _id: d._id });
  Object.assign(d, { status, closedAt: Date.now(), receipt: { reason, hash: film ? hash(film.film) : d.hashes.film, at: Date.now() } });
  await put(Drop, d);
  await record('PICTURE DESTROYED', `Picture drop ${d._id}: ${reason}.`, { actor: d.authorId });
}

export async function mine(user) {
  const who = people(), out = [], since = Date.now() - 48 * 3600e3;
  for (const d of [...await list(Drop, { recipientId: user._id }), ...await list(Drop, { authorId: user._id })]) {
    if (d._tampered) { out.push({ id: d._id, status: 'tampered', createdAt: d.createdAt }); continue; }
    if (d.status !== 'waiting' && d.closedAt < since) continue;
    const sent = d.authorId === user._id, base = { id: d._id, sent, status: d.status, once: d.once, createdAt: d.createdAt, expiresAt: d.expiresAt, collectedAt: d.collectedAt, closedAt: d.closedAt, receipt: d.receipt, person: (await who(sent ? d.recipientId : d.authorId))?.codename };
    try { Object.assign(base, await kmm.elgOpen(d.cipher, d.kid)); } catch { base.status = 'locked'; }
    out.push(base);
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}
export const waiting = async (user) => ({ drops: (await list(Drop, { recipientId: user._id, status: 'waiting' })).filter((d) => !d._tampered && !d.collectedAt && d.expiresAt > Date.now()).length });

export async function collect(user, id, trace) {
  const d = await get(Drop, id, trace);
  if (!d || d.recipientId !== user._id) throw fail(404, 'There is no picture for you at this place.');
  if (d.status === 'waiting' && d.expiresAt <= Date.now()) await close(d, 'expired', 'its time ran out');
  if (d.status !== 'waiting') throw fail(410, 'This picture was already destroyed.');
  const row = await get(DropFilm, d._id, trace), cover = await kmm.elgOpen(row.cipher, row.kid), meta = await kmm.elgOpen(d.cipher, d.kid);
  const ok = hash(cover) === d.hashes.cover && hash(row.film) === d.hashes.film && C.ecdsaVerify(signed(d, meta), d.sig, await kmm.publicById(d.sig.kid));
  trace?.('ECC', 'Seal of the drop checked', { r: d.sig.r, s: d.sig.s, status: ok ? 'VERIFIED' : 'INVALID' });
  if (!ok) throw fail(409, 'The seal of this picture is wrong. It was not made by its author.');
  d.collectedAt ||= Date.now();
  if (d.once) await close(d, 'collected', 'it was collected and wiped'); else await put(Drop, d);
  await record('PICTURE COLLECTED', `Picture drop ${d._id} was collected.`, { actor: user._id });
  return { id: d._id, cover, film: row.film, once: d.once, expiresAt: d.expiresAt, from: (await people()(d.authorId))?.codename, ...meta };
}

// The author takes the picture back, or the collector burns it.
export async function wipe(user, id) {
  const d = await get(Drop, id);
  if (!d || ![d.authorId, d.recipientId].includes(user._id)) throw fail(404, 'There is no such picture.');
  if (d.status === 'waiting') await close(d, 'burned', d.authorId === user._id ? 'taken back by its author' : 'burned by the collector');
}
export async function sweepDrops() {
  for (const d of await list(Drop, { status: 'waiting', expiresAt: { $lte: Date.now() } })) if (!d._tampered) await close(d, 'expired', 'its time ran out');
}

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 3 + 6  ·  SIGNED PICTURES                                         ║
   ║  The browser sends only a SHA-256 hash. The server signs it with the     ║
   ║  agent's ECDSA key, and the signature is hidden with the message. This   ║
   ║  also works for a picture that travelled outside ShadowNet.              ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
const claim = (digest, by) => C.canonical({ use: 'hidden picture', digest, by });
const isHash = (v) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
export async function sign(user, { digests }, trace) {
  need(Array.isArray(digests) && digests.length && digests.length <= 2 && digests.every(isHash), 'Nothing to sign.');
  const { kid } = await kmm.active(user._id, 'ECC'), priv = await kmm.privateById(kid);
  return { sigs: digests.map((x) => ({ kid, by: user._id, ...C.ecdsaSign(claim(x, user._id), priv, trace) })) };
}
export async function verify({ digest, sig }, trace) {
  if (!isHash(digest) || !sig || ![sig.kid, sig.by, sig.r, sig.s].every((v) => typeof v === 'string' && /^[0-9a-f]{1,80}$/.test(v))) return { ok: false };
  const key = await get(KeyPair, sig.kid), ok = !!key && key.kind === 'ECC' && key.userId === sig.by && C.ecdsaVerify(claim(digest, sig.by), sig, await kmm.publicById(sig.kid));
  trace?.('ECC', 'Signature inside the picture checked', { r: sig.r, s: sig.s, status: ok ? 'VERIFIED' : 'INVALID' });
  return { ok, by: ok ? (await people()(sig.by))?.codename : null };
}
