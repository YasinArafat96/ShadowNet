/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 10  ·  THIRD ASYMMETRIC TECHNIQUE  ·  ELLIPTIC CURVES       ║
   ║  EXTRA 6  ·  ECDSA "wax seals" on curve secp256k1, from scratch.         ║
   ║  HMAC proves the SERVER wrote a row. A signature proves WHICH OPERATIVE  ║
   ║  wrote a dispatch.                                                       ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { mod, modInv } from './bigmath.js';
import { hmac } from './hmac.js';
import { sha256 } from './sha256.js';
import { bigToBytes, bigToHex, bytesToBig, concat, hexToBig, randomBelow, randomBytes } from './bytes.js';

// Curve: y² = x³ + 7 over the field of size p. The group has prime order N.
const p = 2n ** 256n - 2n ** 32n - 977n;
export const N = hexToBig('fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141');
export const BASE = {
  x: hexToBig('79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'),
  y: hexToBig('483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8'),
};

// Points use Jacobian coordinates (X, Y, Z) so that only one slow inversion is needed.
const ZERO = [0n, 1n, 0n];
const dbl = ([X, Y, Z]) => {
  if (!Z || !Y) return ZERO;
  const YY = Y * Y % p, S = 4n * X * YY % p, M = 3n * X * X % p;
  const X3 = mod(M * M - 2n * S, p);
  return [X3, mod(M * (S - X3) - 8n * YY * YY, p), 2n * Y * Z % p];
};
const add = (A, B) => {
  if (!A[2]) return B;
  if (!B[2]) return A;
  const z1 = A[2] * A[2] % p, z2 = B[2] * B[2] % p;
  const U1 = A[0] * z2 % p, U2 = B[0] * z1 % p;
  const S1 = A[1] * z2 * B[2] % p, S2 = B[1] * z1 * A[2] % p;
  if (U1 === U2) return S1 === S2 ? dbl(A) : ZERO;
  const H = mod(U2 - U1, p), R = mod(S2 - S1, p), HH = H * H % p, HHH = H * HH % p, V = U1 * HH % p;
  const X3 = mod(R * R - HHH - 2n * V, p);
  return [X3, mod(R * (V - X3) - S1 * HHH, p), H * A[2] * B[2] % p];
};
const mul = (k, pt) => {
  let out = ZERO, cur = [pt.x, pt.y, 1n];
  for (; k; k >>= 1n) { if (k & 1n) out = add(out, cur); cur = dbl(cur); }
  return out;
};
const affine = ([X, Y, Z]) => { const i = modInv(Z, p), i2 = i * i % p; return { x: X * i2 % p, y: Y * i2 * i % p }; };
export const onCurve = ({ x, y }) => mod(y * y - x * x * x - 7n, p) === 0n;

export function eccGenerate(trace) {
  const d = randomBelow(N);
  const pub = affine(mul(d, BASE));
  trace?.('ECC', 'secp256k1 key pair built: Q = d·G', { 'private d': d, 'public Qx': pub.x, 'public Qy': pub.y });
  return { pub, priv: { d } };
}

export function ecdsaSign(message, priv, trace) {
  const h = sha256(message), z = bytesToBig(h), key = bigToBytes(priv.d, 32);
  for (;;) {
    // The nonce depends on the private key, the message AND fresh randomness.
    // If a nonce ever repeats, the private key leaks (see the Analysis Lab).
    const k = mod(bytesToBig(hmac(key, concat(h, randomBytes(32)))), N);
    if (!k) continue;
    const r = mod(affine(mul(k, BASE)).x, N);
    const s = mod(modInv(k, N) * (z + r * priv.d), N);
    if (!r || !s) continue;
    trace?.('ECC', 'ECDSA seal pressed on the message', { 'digest z': z, r, s });
    return { r: bigToHex(r), s: bigToHex(s) };
  }
}

export function ecdsaVerify(message, sig, pub) {
  try {
    const r = hexToBig(sig.r), s = hexToBig(sig.s);
    if (r <= 0n || r >= N || s <= 0n || s >= N || !onCurve(pub)) return false;
    const z = bytesToBig(sha256(message)), w = modInv(s, N);
    const pt = add(mul(z * w % N, BASE), mul(r * w % N, pub));
    return !!pt[2] && mod(affine(pt).x, N) === r;
  } catch { return false; }
}
export const eccPubToJson = (q) => ({ x: bigToHex(q.x), y: bigToHex(q.y) });
export const eccPubFromJson = (j) => ({ x: hexToBig(j.x), y: hexToBig(j.y) });

// ONLY for the Analysis Lab: signs with a nonce chosen by the caller (unsafe).
export function ecdsaSignWithNonce(message, d, k) {
  const z = bytesToBig(sha256(message)), r = mod(affine(mul(k, BASE)).x, N);
  return { z, r, s: mod(modInv(k, N) * (z + r * d), N) };
}
