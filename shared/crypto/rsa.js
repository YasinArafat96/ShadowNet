/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 9 + 10  ·  ASYMMETRIC ALGORITHM No. 1  ·  RSA-2048          ║
   ║  Written from scratch. Used for: user information, profiles, dossiers,   ║
   ║  the 2FA challenge and secret shares.                                    ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { sha256 } from './sha256.js';
import { modInv, modPow, gcd, mod, randomPrime } from './bigmath.js';
import { bigToBytes, bigToHex, bytesToBig, concat, fromUtf8, hexToBig, randomBytes, utf8 } from './bytes.js';

const E = 65537n;

// Rebuild the full private key from its two primes.
export function rsaFromPrimes(p, q) {
  const n = p * q;
  const phi = (p - 1n) * (q - 1n);
  const d = modInv(E, phi); // Extended Euclid: e·d ≡ 1 (mod φ(n))
  return { pub: { n, e: E }, priv: { n, e: E, d, p, q, dp: d % (p - 1n), dq: d % (q - 1n), qi: modInv(q, p) } };
}

export async function rsaGenerate(bits = 2048, trace) {
  for (;;) {
    const a = await randomPrime(bits / 2);
    const b = await randomPrime(bits / 2);
    if (a.prime === b.prime || gcd(E, (a.prime - 1n) * (b.prime - 1n)) !== 1n) continue;
    const pair = rsaFromPrimes(a.prime, b.prime);
    trace?.('RSA', 'Two 1024-bit primes found with Miller-Rabin', { p: a.prime, q: b.prime, 'candidates tested': a.tested + b.tested });
    trace?.('RSA', 'Key pair built, d from Extended Euclid', { 'modulus n': pair.pub.n, 'public exponent e': E, 'private exponent d': pair.priv.d });
    return pair;
  }
}

// ---- OAEP padding (RFC 8017). Plain "textbook" RSA always gives the same
// ciphertext for the same message. OAEP mixes in a random seed, so encrypting
// "RAVEN" twice gives two unrelated ciphertexts.
const L_HASH = sha256('');
function mgf1(seed, length) {
  const out = new Uint8Array(length);
  for (let at = 0, c = 0; at < length; at += 32, c++) {
    const block = sha256(concat(seed, new Uint8Array([c >>> 24, c >>> 16, c >>> 8, c])));
    out.set(block.subarray(0, Math.min(32, length - at)), at);
  }
  return out;
}
const xor = (a, b) => a.map((v, i) => v ^ b[i]);

function oaepPad(msg, k) {
  const db = new Uint8Array(k - 33);
  db.set(L_HASH);
  db[db.length - msg.length - 1] = 1;
  db.set(msg, db.length - msg.length);
  const seed = randomBytes(32);
  const maskedDb = xor(db, mgf1(seed, db.length));
  return concat(new Uint8Array(1), xor(seed, mgf1(maskedDb, 32)), maskedDb);
}
function oaepUnpad(em) {
  const maskedDb = em.slice(33);
  const seed = xor(em.slice(1, 33), mgf1(maskedDb, 32));
  const db = xor(maskedDb, mgf1(seed, maskedDb.length));
  let bad = em[0];
  for (let i = 0; i < 32; i++) bad |= db[i] ^ L_HASH[i];
  let at = 32;
  while (at < db.length && db[at] === 0) at++;
  if (bad || db[at] !== 1) throw new Error('RSA decryption failed');
  return db.slice(at + 1);
}

const size = (n) => Math.ceil(n.toString(16).length / 2);

// ENCRYPT: c = m^e mod n. Long text is cut into blocks.
export function rsaEncrypt(text, pub, trace, label = 'field') {
  const k = size(pub.n), max = k - 66, data = utf8(text), blocks = [];
  for (let at = 0; at < data.length || at === 0; at += max) {
    const m = bytesToBig(oaepPad(data.slice(at, at + max), k));
    blocks.push(bigToHex(modPow(m, pub.e, pub.n)));
  }
  trace?.('RSA', `Encrypted ${label}: c = m^e mod n`, { 'ciphertext c': blocks });
  return blocks;
}

// DECRYPT: m = c^d mod n, done four times faster with the Chinese Remainder Theorem.
export function rsaDecrypt(blocks, priv) {
  const k = size(priv.n);
  return fromUtf8(concat(...blocks.map((hex) => {
    const c = hexToBig(hex);
    if (c >= priv.n) throw new Error('RSA decryption failed');
    const m1 = modPow(c, priv.dp, priv.p);
    const m2 = modPow(c, priv.dq, priv.q);
    const h = mod(priv.qi * (m1 - m2), priv.p);
    return oaepUnpad(bigToBytes(m2 + h * priv.q, k));
  })));
}

export const rsaPubToJson = (p) => ({ n: bigToHex(p.n), e: bigToHex(p.e) });
export const rsaPubFromJson = (j) => ({ n: hexToBig(j.n), e: hexToBig(j.e) });
export const rsaPrivToText = (k) => `${bigToHex(k.p)}.${bigToHex(k.q)}`;
export const rsaPrivFromText = (t) => rsaFromPrimes(...t.split('.').map(hexToBig)).priv;
