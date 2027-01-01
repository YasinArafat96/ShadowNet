/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 9 + 10  ·  ASYMMETRIC ALGORITHM No. 2  ·  ELGAMAL-2048      ║
   ║  Written from scratch. Used for: dispatches (posts), contingency posts,  ║
   ║  the audit ledger, and wrapping private keys. No symmetric cipher.       ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { jacobi, mod, modInv, modPow } from './bigmath.js';
import { bigToBytes, bigToHex, bytesToBig, concat, fromUtf8, hexToBig, randomBelow, randomBytes, randomHex, utf8 } from './bytes.js';
import { ROUNDS, stretch } from './password.js';

// Public 2048-bit safe prime P = 2Q + 1 (RFC 3526, group 14) with generator 2.
// The prime is public in ElGamal, and a well-known one can be checked by anyone.
export const P = BigInt('0x' + `
FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B139B22514A08798E3404DD
EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7ED
EE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3DC2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F
83655D23DCA3AD961C62F356208552BB9ED529077096966D670C354E4ABC9804F1746C08CA18217C32905E462E36CE3B
E39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9DE2BCBF6955817183995497CEA956AE515D2261898FA0510
15728E5A8AACAA68FFFFFFFFFFFFFFFF`.replace(/\s/g, ''));
export const Q = (P - 1n) / 2n;
export const G = 2n;
const EXP = 1n << 256n; // 256-bit secret exponents

export function elgamalGenerate(trace) {
  const x = randomBelow(EXP);
  const y = modPow(G, x, P);
  trace?.('ElGamal', 'Key pair built: y = g^x mod p', { 'prime p': P, 'private x': x, 'public y': y });
  return { pub: { y }, priv: { x } };
}

const CHUNK = 240;

// ENCRYPT one block: a = g^k, b = m · y^k. The number k is new for every block.
// m is first moved into the subgroup of squares. Without this step an attacker
// could learn one bit of every message (its quadratic residuosity).
export const elgamalEncrypt = (text, pub, trace, label) => elgamalEncryptBytes(utf8(text), pub, trace, label);
export function elgamalEncryptBytes(data, pub, trace, label = 'message') {
  const blocks = [];
  let shown;
  for (let at = 0; at < data.length || at === 0; at += CHUNK) {
    let m = bytesToBig(concat(new Uint8Array([1]), randomBytes(8), data.slice(at, at + CHUNK)));
    if (jacobi(m, P) !== 1) m = P - m;
    const k = randomBelow(EXP);
    const a = modPow(G, k, P);
    const b = (m * modPow(pub.y, k, P)) % P;
    blocks.push({ a: bigToHex(a), b: bigToHex(b) });
    shown ??= k;
  }
  trace?.('ElGamal', `Encrypted ${label}: a = g^k, b = m·y^k`, { 'ephemeral k (block 1)': shown, blocks: blocks.length, a: blocks[0].a, b: blocks[0].b });
  return blocks;
}

// DECRYPT one block: m = b · (a^x)^-1 mod p
export const elgamalDecrypt = (blocks, priv) => fromUtf8(elgamalDecryptBytes(blocks, priv));
export function elgamalDecryptBytes(blocks, priv) {
  return concat(...blocks.map(({ a, b }) => {
    let m = mod(hexToBig(b) * modInv(modPow(hexToBig(a), priv.x, P), P), P);
    if (m > Q) m = P - m;
    const raw = bigToBytes(m);
    if (raw[0] !== 1 || raw.length < 9) throw new Error('ElGamal decryption failed');
    return raw.slice(9);
  }));
}

/* ┌──────────────────────────────────────────────────────────────────────────┐
   │  REQUIREMENT 5 + 9  ·  PASSPHRASE WRAPPING WITHOUT A SYMMETRIC CIPHER    │
   │  Normal systems lock a private key with AES. AES is not allowed here.    │
   │  So the passphrase itself is turned into an ElGamal PRIVATE key, and the │
   │  key is encrypted to the matching PUBLIC key.                            │
   └──────────────────────────────────────────────────────────────────────────┘ */
export function keyFromPassphrase(passphrase, saltHex, rounds = ROUNDS) {
  const x = bytesToBig(stretch(passphrase, saltHex, rounds)) || 1n;
  return { pub: { y: modPow(G, x, P) }, priv: { x } };
}
export function wrapWithPassphrase(secret, passphrase) {
  const salt = randomHex(16);
  return { salt, rounds: ROUNDS, blocks: elgamalEncrypt(secret, keyFromPassphrase(passphrase, salt).pub) };
}
export const unwrapWithPassphrase = (w, passphrase) => elgamalDecrypt(w.blocks, keyFromPassphrase(passphrase, w.salt, w.rounds).priv);
