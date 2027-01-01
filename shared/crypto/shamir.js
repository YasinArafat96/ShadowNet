/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 1  ·  SHAMIR SECRET SHARING (the "two-man rule" in spy films)     ║
   ║  A secret is hidden as the starting height of a random curve. Any k      ║
   ║  points redraw the curve. With k-1 points every secret is still possible.║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { mod, modInv } from './bigmath.js';
import { bigToHex, hexToBig, randomBelow } from './bytes.js';

const F = 2n ** 521n - 1n; // a Mersenne prime, larger than any secret we split

export function splitSecret(secret, k, n) {
  const coeff = [secret, ...Array.from({ length: k - 1 }, () => randomBelow(F))];
  return Array.from({ length: n }, (_, i) => {
    const x = BigInt(i + 1);
    let y = 0n;
    for (let j = k - 1; j >= 0; j--) y = mod(y * x + coeff[j], F);
    return `${i + 1}:${bigToHex(y)}`;
  });
}

// Lagrange interpolation at x = 0 gives the secret back.
export function joinShares(shares) {
  const pts = shares.map((s) => { const [x, y] = s.split(':'); return { x: BigInt(x), y: hexToBig(y) }; });
  return pts.reduce((sum, a) => {
    let num = 1n, den = 1n;
    for (const b of pts) if (b !== a) { num = mod(num * -b.x, F); den = mod(den * (a.x - b.x), F); }
    return mod(sum + a.y * num * modInv(den, F), F);
  }, 0n);
}
