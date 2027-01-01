/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FROM-SCRATCH RULE  ·  NUMBER THEORY ENGINE                              ║
   ║  Modular exponentiation, Extended Euclid, Miller-Rabin, prime search.    ║
   ║  RSA, ElGamal and ECC are all built on these functions.                  ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { bytesToBig, randomBelow, randomBytes } from './bytes.js';

export const mod = (a, m) => { const r = a % m; return r < 0n ? r + m : r; };

// base^exp mod m by square-and-multiply: one squaring per exponent bit.
export function modPow(base, exp, m) {
  let result = 1n;
  base = mod(base, m);
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % m;
    base = (base * base) % m;
    exp >>= 1n;
  }
  return result;
}

// Extended Euclidean algorithm: finds x, y with a·x + b·y = gcd(a, b).
export function egcd(a, b) {
  let [r0, r1, s0, s1, t0, t1] = [a, b, 1n, 0n, 0n, 1n];
  while (r1) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
    [t0, t1] = [t1, t0 - q * t1];
  }
  return { gcd: r0, x: s0, y: t0 };
}
export const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };

export function modInv(a, m) {
  const { gcd: g, x } = egcd(mod(a, m), m);
  if (g !== 1n) throw new Error('No modular inverse exists');
  return mod(x, m);
}

// Jacobi symbol (a/n). For prime n, 1 means "a is a square mod n".
export function jacobi(a, n) {
  a = mod(a, n);
  let sign = 1;
  while (a) {
    while (!(a & 1n)) { a >>= 1n; const r = n & 7n; if (r === 3n || r === 5n) sign = -sign; }
    [a, n] = [n, a];
    if ((a & 3n) === 3n && (n & 3n) === 3n) sign = -sign;
    a %= n;
  }
  return n === 1n ? sign : 0;
}

export function isqrt(n) {
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
  for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; }
}

const SMALL = [];
for (let n = 3; n < 2000; n += 2) if (SMALL.every((p) => n % p)) SMALL.push(n);
const SMALL_BIG = SMALL.map(BigInt);

// Miller-Rabin primality test. A composite survives one round with chance
// at most 1/4, so 20 rounds leave an error chance below 1 in 10^12.
export function millerRabin(n, rounds = 20) {
  if (n < 2n) return false;
  if (n === 2n || n === 3n) return true;
  if (!(n & 1n)) return false;
  let d = n - 1n, s = 0;
  while (!(d & 1n)) { d >>= 1n; s++; }
  next: for (let i = 0; i < rounds; i++) {
    const a = n < 6n ? 2n : randomBelow(n - 3n) + 1n;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let j = 1; j < s; j++) { x = (x * x) % n; if (x === n - 1n) continue next; }
    return false;
  }
  return true;
}

export const tick = () => new Promise((r) => setTimeout(r, 0));

// Random prime with exactly `bits` bits. The two top bits are set so that the
// product of two such primes always has full length. It pauses now and then so
// the server can still answer other people while it searches.
export async function randomPrime(bits) {
  let tested = 0;
  for (;;) {
    let n = bytesToBig(randomBytes(bits / 8)) | (3n << BigInt(bits - 2)) | 1n;
    for (let step = 0; step < 400; step++, n += 2n) {
      if (SMALL_BIG.some((p) => n % p === 0n && n !== p)) continue;
      if (++tested % 8 === 0) await tick();
      if (n >> BigInt(bits) === 0n && millerRabin(n, 1) && millerRabin(n, 20)) return { prime: n, tested };
    }
  }
}
