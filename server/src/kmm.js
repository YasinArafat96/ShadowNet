/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 5  ·  KEY MANAGEMENT MODULE (KMM)                           ║
   ║    generate()  key GENERATION     RSA + ElGamal + ECC for each operative ║
   ║    directory() key DISTRIBUTION   public keys with fingerprints          ║
   ║    KeyPair     key STORAGE        private keys wrapped by a master key   ║
   ║    rotate()    key ROTATION       new keys + automatic re-encryption     ║
   ║    revoke()    key REVOCATION     destroys private keys (crypto-shred)   ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import * as C from '../../shared/crypto/index.js';
import { config } from './config.js';
import { Assignment, Attachment, Contingency, Dispatch, Drop, DropFilm, KeyPair, Protocol, Ticket, User } from './models.js';
import { get, list, put } from './vault.js';

export const SYSTEM = 'SYSTEM'; // owner of the key that encrypts the audit ledger

// KEY STORAGE: the master key pair comes from MASTER_SECRET in .env. It is never
// saved in the database. Private keys are locked with ElGamal, not with AES.
const master = C.keyFromPassphrase(config.masterSecret, config.masterSalt, 20000);
const lock = (text) => C.elgamalEncrypt(text, master.pub);
const unlock = (blocks) => C.elgamalDecrypt(blocks, master.priv);

const codec = {
  RSA: { make: (t) => C.rsaGenerate(2048, t), pub: C.rsaPubToJson, readPub: C.rsaPubFromJson, priv: C.rsaPrivToText, readPriv: C.rsaPrivFromText },
  ELGAMAL: { make: C.elgamalGenerate, pub: ({ y }) => ({ y: C.bigToHex(y) }), readPub: (j) => ({ y: C.hexToBig(j.y) }), priv: ({ x }) => C.bigToHex(x), readPriv: (t) => ({ x: C.hexToBig(t) }) },
  ECC: { make: C.eccGenerate, pub: C.eccPubToJson, readPub: C.eccPubFromJson, priv: ({ d }) => C.bigToHex(d), readPriv: (t) => ({ d: C.hexToBig(t) }) },
};
export const KINDS = Object.keys(codec);

// Unwrapped keys stay in memory for one minute only.
const hot = new Map();
const forget = (kid) => hot.delete(kid);

/* ---- KMM · KEY GENERATION ---------------------------------------------- */
const pool = []; // the seed script can put ready-made RSA primes here
export const addToPool = (primes) => pool.push(...primes);

export async function makePairs(kinds, trace) {
  const out = {};
  for (const kind of kinds) {
    if (kind === 'RSA' && pool.length) out[kind] = C.rsaFromPrimes(...pool.pop().split('.').map(C.hexToBig));
    else out[kind] = await codec[kind].make(trace);
  }
  return out;
}
export async function storePairs(userId, pairs, trace) {
  const rows = {};
  for (const [kind, pair] of Object.entries(pairs)) {
    const version = 1 + (await KeyPair.countDocuments({ userId, kind }));
    rows[kind] = await put(KeyPair, {
      _id: C.randomHex(8), userId, kind, version, status: 'active', createdAt: Date.now(), retiredAt: null,
      pub: codec[kind].pub(pair.pub), wrapped: lock(codec[kind].priv(pair.priv)),
    }, trace);
    trace?.('KMM', `${kind} private key wrapped with the ElGamal master key`, { 'wrapped a': rows[kind].wrapped[0].a, 'wrapped b': rows[kind].wrapped[0].b });
  }
  return rows;
}
export const generate = async (userId, kinds = KINDS, trace) => storePairs(userId, await makePairs(kinds, trace), trace);

/* ---- KMM · KEY LOOK-UP --------------------------------------------------- */
export async function active(userId, kind) {
  const row = await get(KeyPair, { userId, kind, status: 'active' });
  if (!row) throw Object.assign(new Error('No active key. The keys may be suspended or destroyed.'), { status: 423 });
  return { kid: row._id, version: row.version, pub: codec[kind].readPub(row.pub) };
}
export async function publicById(kid) {
  const row = await get(KeyPair, kid);
  return row && codec[row.kind].readPub(row.pub);
}
export async function privateById(kid) {
  const cached = hot.get(kid);
  if (cached && cached.until > Date.now()) return cached.key;
  const row = await get(KeyPair, kid);
  if (!row?.wrapped) throw Object.assign(new Error('The private key for this data was destroyed.'), { status: 410 });
  if (row.status === 'suspended') throw Object.assign(new Error('The keys for this account are suspended.'), { status: 423 });
  const key = codec[row.kind].readPriv(unlock(row.wrapped));
  hot.set(kid, { key, until: Date.now() + 60e3 });
  return key;
}

/* ---- KMM · KEY DISTRIBUTION --------------------------------------------- */
export const fingerprint = (pub) => C.sha256Hex(C.canonical(pub)).slice(0, 32).match(/.{4}/g).join(' ');
export async function directory(userId) {
  return (await list(KeyPair, { userId })).map((k) => ({
    id: k._id, kind: k.kind, version: k.version, status: k._tampered ? 'tampered' : k.status, createdAt: k.createdAt, retiredAt: k.retiredAt,
    fingerprint: fingerprint(k.pub), pub: k.pub, destroyed: !k.wrapped,
  }));
}
// An operative can take a copy of the private keys, locked with their own passphrase.
export async function exportBundle(userId, passphrase, trace) {
  const keys = {};
  for (const kind of KINDS) { const { kid } = await active(userId, kind); keys[kind] = codec[kind].priv(await privateById(kid)); }
  const wrapped = C.wrapWithPassphrase(JSON.stringify(keys), passphrase);
  trace?.('KMM', 'Key bundle wrapped with a passphrase-derived ElGamal key', { salt: wrapped.salt, blocks: wrapped.blocks.length });
  return { format: 'shadownet-keybundle-v1', ...wrapped };
}

/* ---- helpers that encrypt data for one owner ------------------------------ */
export const rsaSeal = (fields, pub, trace) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, C.rsaEncrypt(String(v ?? ''), pub, trace, k)]));
export async function rsaOpen(sealed, kid, only) {
  const priv = await privateById(kid);
  return Object.fromEntries((only ?? Object.keys(sealed)).map((k) => [k, sealed[k] ? C.rsaDecrypt(sealed[k], priv) : '']));
}
export async function elgSeal(userId, value, trace, label) {
  const { kid, pub } = await active(userId, 'ELGAMAL');
  return { kid, cipher: C.elgamalEncrypt(JSON.stringify(value), pub, trace, label) };
}
export const elgOpen = async (cipher, kid) => JSON.parse(C.elgamalDecrypt(cipher, await privateById(kid)));

export async function elgSealBytes(userId, bytes, trace, label) {
  const { kid, pub } = await active(userId, 'ELGAMAL');
  return { kid, cipher: C.elgamalEncryptBytes(bytes, pub, trace, label) };
}
export const elgOpenBytes = async (cipher, kid) => C.elgamalDecryptBytes(cipher, await privateById(kid));

// The text that a dispatch signature covers.
export const sealText = (d, content) => C.canonical({ id: d._id, author: d.authorId, audience: d.audience, to: d.recipientId, content });

/* ---- KMM · KEY ROTATION ---------------------------------------------------
   1. make new keys   2. decrypt every active record with the old key
   3. encrypt it again with the new key   4. retire and destroy the old key    */
export async function rotate(userId, newPairs, trace) {
  const user = await get(User, userId);
  const old = (await list(KeyPair, { userId, status: 'active' }));
  if (old.some((k) => k._tampered)) throw Object.assign(new Error('A stored key failed its integrity check. Restore it before rotation.'), { status: 409 });
  const next = await storePairs(userId, newPairs, trace);
  const pub = Object.fromEntries(KINDS.map((k) => [k, codec[k].readPub(next[k].pub)]));
  const oldIds = old.map((k) => k._id);
  let records = 0, skipped = 0;
  const each = async (Model, query, fn) => {
    for (const row of await list(Model, query, { limit: 1e9 })) {
      if (row._tampered) { skipped++; continue; }
      await fn(row); await put(Model, row); records++;
    }
  };

  const plain = { enc: await rsaOpen(user.enc, user.rsaKid), dossier: await rsaOpen(user.dossier, user.rsaKid) };
  user.enc = rsaSeal(plain.enc, pub.RSA); user.dossier = rsaSeal(plain.dossier, pub.RSA); user.rsaKid = next.RSA._id;
  await put(User, user); records++;

  await each(Dispatch, { authorId: userId, status: 'live' }, async (d) => {
    const content = await elgOpen(d.cipher, d.kid);
    d.cipher = C.elgamalEncrypt(JSON.stringify(content), pub.ELGAMAL); d.kid = next.ELGAMAL._id;
    d.sig = { kid: next.ECC._id, ...C.ecdsaSign(sealText(d, content), newPairs.ECC.priv) };
  });
  await each(Attachment, { authorId: userId }, async (a) => {
    a.cipher = C.elgamalEncryptBytes(await elgOpenBytes(a.cipher, a.kid), pub.ELGAMAL); a.kid = next.ELGAMAL._id;
  });
  // EXTRA 18 + 20: the signature stays valid, because it covers the plain text
  for (const [Model, mine] of [[Drop, { authorId: userId }], [DropFilm, { authorId: userId }], [Ticket, { userId }], [Assignment, { userId }]]) await each(Model, mine, async (d) => {
    d.cipher = C.elgamalEncrypt(JSON.stringify(await elgOpen(d.cipher, d.kid)), pub.ELGAMAL); d.kid = next.ELGAMAL._id;
  });
  await each(Contingency, { _id: userId }, async (c) => {
    for (const part of [c, c.log]) { part.cipher = C.elgamalEncrypt(JSON.stringify(await elgOpen(part.cipher, part.kid)), pub.ELGAMAL); part.kid = next.ELGAMAL._id; }
  });
  await each(Contingency, { triggeredAt: { $gt: 0 } }, async (c) => {
    for (const r of c.releases) if (oldIds.includes(r.kid)) { r.cipher = C.elgamalEncrypt(JSON.stringify(await elgOpen(r.cipher, r.kid)), pub.ELGAMAL); r.kid = next.ELGAMAL._id; }
  });
  await each(Protocol, {}, async (p) => {
    for (const s of p.shares) if (s.enc && oldIds.includes(s.kid)) { s.enc = C.rsaEncrypt(C.rsaDecrypt(s.enc, await privateById(s.kid)), pub.RSA); s.kid = next.RSA._id; }
  });

  for (const k of old) {
    k.status = 'retired'; k.retiredAt = Date.now();
    if (!skipped) k.wrapped = null; // nothing uses it any more, so destroy it
    await put(KeyPair, k); forget(k._id);
  }
  trace?.('KMM', 'Rotation finished', { 'records re-encrypted': records, 'records skipped (tampered)': skipped, 'old keys': skipped ? 'retired, kept for recovery' : 'destroyed' });
  return { records, skipped };
}

/* ---- KMM · SUSPEND, RESTORE AND REVOKE ------------------------------------ */
export async function setKeyStatus(userId, status) {
  for (const k of await list(KeyPair, { userId, status: { $in: ['active', 'suspended'] } })) {
    if (k._tampered) continue;
    k.status = status;
    if (status === 'revoked') { k.wrapped = null; k.retiredAt = Date.now(); }
    await put(KeyPair, k); forget(k._id);
  }
}
export async function ensureSystemKeys() {
  if (!(await KeyPair.countDocuments({ userId: SYSTEM }))) await generate(SYSTEM, ['ELGAMAL', 'ECC']);
}
