/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 3  ·  PASSWORD HASHING  ·  part 1 of 2                      ║
   ║  SHA-256 written from scratch (FIPS 180-4). No crypto library is used.   ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { utf8, toHex } from './bytes.js';

// The 64 round constants: first 32 bits of the fractional part of the cube
// roots of the first 64 primes. They are calculated here, not copied.
const primes = [];
for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
const icbrt = (n) => { let x = 1n << 40n; for (;;) { const y = (2n * x + n / (x * x)) / 3n; if (y >= x) return x; x = y; } };
const isqrtSmall = (n) => { let x = 1n << 40n; for (;;) { const y = (x + n / x) / 2n; if (y >= x) return x; x = y; } };
const K = new Int32Array(primes.map((p) => Number(BigInt.asIntN(32, icbrt(BigInt(p) << 96n)))));
const H0 = primes.slice(0, 8).map((p) => Number(BigInt.asIntN(32, isqrtSmall(BigInt(p) << 64n))));

const W = new Int32Array(64);

function compress(h, block, at) {
  for (let i = 0; i < 16; i++, at += 4) W[i] = (block[at] << 24) | (block[at + 1] << 16) | (block[at + 2] << 8) | block[at + 3];
  for (let i = 16; i < 64; i++) {
    const x = W[i - 15], y = W[i - 2];
    const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
    const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
    W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
  }
  let [a, b, c, d, e, f, g, k] = h;
  for (let i = 0; i < 64; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const t1 = (k + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
  }
  h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
}

export function sha256(message) {
  const m = typeof message === 'string' ? utf8(message) : message;
  // Padding: a single 1 bit, zeros, then the message length as 64 bits.
  const padded = new Uint8Array(((m.length + 8) >> 6 << 6) + 64);
  padded.set(m);
  padded[m.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(m.length / 0x20000000));
  view.setUint32(padded.length - 4, (m.length << 3) >>> 0);
  const h = new Int32Array(H0);
  for (let i = 0; i < padded.length; i += 64) compress(h, padded, i);
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  h.forEach((v, i) => outView.setInt32(i * 4, v));
  return out;
}
export const sha256Hex = (m) => toHex(sha256(m));
