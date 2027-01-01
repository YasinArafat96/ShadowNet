/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 2  ·  CRYPTANALYSIS LAB: THE ATTACKS                              ║
   ║  Nine real attacks. Each one has                                         ║
   ║    weak()  makes a target with a classic mistake                         ║
   ║    own()   makes a target the way ShadowNet really does it               ║
   ║    solve() the attack. It is the SAME code for both, and it gets only    ║
   ║            what an enemy can see (public values), never the secret.      ║
   ║  solve() is a generator. It pauses often, so the screen stays alive, a   ║
   ║  time limit works, and the person can stop it.                           ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { gcd, isqrt, millerRabin, mod, modInv, modPow } from './bigmath.js';
import { bytesToBig, bigToBytes, canonical, fromUtf8, hexToBig, randomBelow, randomBytes, randomHex, toHex, utf8 } from './bytes.js';
import { N, eccGenerate, eccPubFromJson, ecdsaSign, ecdsaSignWithNonce, ecdsaVerify } from './ecc.js';
import { G, P } from './elgamal.js';
import { hashPassword, stretch } from './password.js';
import { rsaEncrypt, rsaPubFromJson } from './rsa.js';
import { sha256, sha256Hex } from './sha256.js';

const prime = (bits) => { for (;;) { const n = (randomBelow(1n << BigInt(bits)) | (3n << BigInt(bits - 2))) | 1n; if (millerRabin(n, 1) && millerRabin(n, 12)) return n; } };
const nextPrime = (n) => { n |= 1n; do n += 2n; while (!millerRabin(n, 12)); return n; };
const toBig = (text) => bytesToBig(utf8(text)), toText = (n) => fromUtf8(bigToBytes(n)), E = 65537n;
const fits = (text, n) => { const m = toBig(text); if (!text || m >= n) throw new Error('This secret is too long for such a small key. Use fewer letters.'); return m; };
const lost = (why, steps, more) => ({ broken: false, why, steps, ...more });
const won = (secret, steps, log, more) => ({ broken: true, secret, steps, log, ...more });
const decrypt = (c, d, n) => toText(modPow(c, d, n));

/* 1. FERMAT: if p and q are close, then n = a² - b² is found almost at once. */
export const fermat = {
  weak(secret) { const p = prime(256), q = nextPrime(p + (1n << 134n) + randomBelow(1n << 134n)), n = p * q; return { n, e: E, c: modPow(fits(secret, n), E, n) }; },
  own: (secret, me) => rsaPubFromJson(me.rsa),
  * solve({ n, e, c }) {
    let a = isqrt(n) + 1n, steps = 1, b;
    for (;; a++, steps++) { const b2 = a * a - n; if ([0n, 1n, 4n, 9n].includes(b2 & 15n)) { b = isqrt(b2); if (b * b === b2) break; } if (steps % 16 === 0) yield steps; }
    const p = a - b, q = a + b, d = modInv(e, (p - 1n) * (q - 1n));
    return won(decrypt(c, d, n), steps, { 'public n': n, a, b, 'found p = a - b': p, 'found q = a + b': q, 'private d': d });
  },
};

/* 2. WIENER: a small private d hides inside the continued fraction of e/n. */
export const wiener = {
  weak(secret) { for (;;) { const p = prime(256), q = prime(256), phi = (p - 1n) * (q - 1n), d = prime(110), n = p * q; if (gcd(d, phi) === 1n && p !== q) { const e = modInv(d, phi); return { n, e, c: modPow(fits(secret, n), e, n) }; } } },
  own: (secret, me) => rsaPubFromJson(me.rsa),
  * solve({ n, e, c }) {
    let [x, y, h0, h1, k0, k1] = [e, n, 0n, 1n, 1n, 0n], steps = 0; const probe = modPow(2n, e, n), limit = isqrt(isqrt(n)), path = [];
    while (y) {
      const t = x / y; [x, y] = [y, x - t * y]; [h0, h1] = [h1, t * h1 + h0]; [k0, k1] = [k1, t * k1 + k0]; steps++;
      if (k1 > limit) break; // Wiener's proof covers only d below about n^(1/4)
      path.push(`${h1}/${k1}`);
      if (h1 && modPow(probe, k1, n) === 2n) return won(decrypt(c, k1, n), steps, { 'public n': n, 'public e': e, 'fraction k/d': `${h1} / ${k1}`, 'private d': k1 }, { path });
      yield steps;
    }
    return lost(`Every fraction that could be the key was tested, and none is. The private exponent is about ${n.toString(2).length} bits long, far outside the reach of this attack.`, steps, { path, final: true });
  },
};

/* 3. POLLARD RHO: a random-looking walk runs into its own tail. */
export const rho = {
  weak(secret, bits = 57) { for (;;) { const p = prime(Math.floor(bits / 2)), q = prime(Math.ceil(bits / 2)), n = p * q; if (p !== q && gcd(E, (p - 1n) * (q - 1n)) === 1n) return { n, e: E, c: modPow(secret ? fits(secret, n) : 2n, E, n) }; } },
  own: (secret, me) => rsaPubFromJson(me.rsa),
  * solve({ n, e, c }) {
    let steps = 0, f = n;
    for (let k = 1n; f === n; k++) { let x = 2n, y = 2n; f = 1n; while (f === 1n) { x = (x * x + k) % n; y = (y * y + k) % n; y = (y * y + k) % n; f = gcd(x > y ? x - y : y - x, n); if (++steps % 100 === 0) yield steps; } }
    const walk = []; for (let i = 0, x = 2n; i < 24; i++) { walk.push(String(x % f)); x = (x * x + 1n) % n; }
    const d = modInv(e, (f - 1n) * (n / f - 1n));
    return won(decrypt(c, d, n), steps, { 'public n': n, 'found p': f, 'found q': n / f, 'private d': d }, { walk });
  },
};

/* 4. BABY-STEP GIANT-STEP: small steps and giant steps meet in the middle. */
export const babyGiant = {
  weak(secret) { const p = nextPrime(prime(38)), g = 5n, x = randomBelow(p - 1n), y = modPow(g, x, p), k = randomBelow(p - 1n); return { p, g, y, a: modPow(g, k, p), b: fits(secret, p) * modPow(y, k, p) % p }; },
  own: (secret, me) => ({ p: P, g: G, y: hexToBig(me.elgamal.y) }),
  * solve({ p, g, y, a, b }) {
    const need = isqrt(p) + 1n, size = need > 150000n && p > 1n << 64n ? 150000n : need, table = new Map(); let cur = 1n, steps = 0;
    for (let j = 0n; j < size; j++) { if (!table.has(cur)) table.set(cur, j); cur = cur * g % p; if (++steps % 200 === 0) yield steps; }
    const leap = modInv(modPow(g, size, p), p); cur = y;
    for (let i = 0n; i <= need; i++) { if (++steps % 200 === 0) yield steps; if (table.has(cur)) { const x = i * size + table.get(cur); return won(toText(mod(b * modInv(modPow(a, x, p), p), p)), steps, { 'prime p': p, 'public y': y, 'baby steps in the table': size, 'giant steps': i, 'private x': x }, { at: Number(x * 1000n / p) / 1000 }); } cur = cur * leap % p; }
    return lost('No meeting point.', steps);
  },
};

/* 5. REPEATED NONCE: two signatures with the same random number give the key. */
const forge = 'I resign. Send my pay to the enemy.';
export const nonce = {
  weak(secret) { const { pub, priv } = eccGenerate(), k = bytesToBig(randomBytes(31)), make = (m) => { const { r, s, z } = ecdsaSignWithNonce(m, priv.d, k); return { r, s, z }; }; return { pub, one: make(secret), two: make(secret + ' Come alone.') }; },
  own(secret, me) { const part = ({ digest, sig }) => ({ r: hexToBig(sig.r), s: hexToBig(sig.s), z: bytesToBig(sha256(canonical({ use: 'hidden picture', digest, by: sig.by }))) }); return { pub: eccPubFromJson(me.ecc), one: part(me.seals[0]), two: part(me.seals[1]) }; },
  * solve({ pub, one, two }) {
    yield 1; const k = mod((one.z - two.z) * modInv(one.s - two.s, N), N); yield 2;
    const d = mod((one.s * k - one.z) * modInv(one.r, N), N), fake = ecdsaSign(forge, { d }), works = ecdsaVerify(forge, fake, pub), log = { 'r of signature 1': one.r, 'r of signature 2': two.r, 'calculated nonce k': k, 'calculated private d': d };
    return works ? won(`Forged and accepted: "${forge}"`, 3, log) : lost('The two values r are different, so the two nonces are different. The calculated key is nonsense, and the forged signature is refused.', 3, { log, final: true });
  },
};

/* 6. NO PADDING: the same word always gives the same ciphertext, so guess it. */
const PINS = 10000, pin = (i) => String(i).padStart(4, '0');
export const padding = {
  weak(secret, bits, me) { const pub = rsaPubFromJson(me.rsa); return { ...pub, c: modPow(toBig(secret), pub.e, pub.n), encrypt: (t) => modPow(toBig(t), pub.e, pub.n) }; },
  own(secret, me) { const pub = rsaPubFromJson(me.rsa), encrypt = (t) => hexToBig(rsaEncrypt(t, pub)[0]); return { ...pub, c: encrypt(secret), encrypt }; },
  * solve({ n, c, encrypt }) {
    for (let i = 0; i < PINS; i++) { if (encrypt(pin(i)) === c) return won(pin(i), i + 1, { 'public n (2048 bits)': n, 'ciphertext c': c, 'the guess that matched': pin(i) }, { at: i }); if (i % 4 === 0) yield i + 1; }
    return lost('All 10,000 codes were encrypted and compared, and none matched. OAEP mixes in a new random seed, so even the correct code gives a different ciphertext each time.', PINS, { final: true, log: { 'ciphertext c': c, 'same code, encrypted again': encrypt('0000'), 'and again': encrypt('0000') } });
  },
};

/* 7. HASTAD: one unpadded message to three people, e = 3. Take a cube root. */
const three = () => { const list = []; while (list.length < 3) { const p = prime(256), q = prime(256); if (p % 3n === 2n && q % 3n === 2n && p !== q) list.push(p * q); } return list; };
const cubeRoot = (n) => { let x = 1n << BigInt(Math.ceil(n.toString(2).length / 3) + 1); for (;;) { const y = (2n * x + n / (x * x)) / 3n; if (y >= x) return x; x = y; } };
export const hastad = {
  weak(secret) { const ns = three(); return { ns, cs: ns.map((n) => modPow(fits(secret, n), 3n, n)) }; },
  own(secret) { const ns = []; while (ns.length < 3) { const p = prime(384), q = prime(384); if (p % 3n === 2n && q % 3n === 2n && p !== q) ns.push(p * q); } return { ns, cs: ns.map((n) => hexToBig(rsaEncrypt(secret, { n, e: 3n })[0])) }; },
  * solve({ ns, cs }) {
    const all = ns.reduce((a, b) => a * b); let sum = 0n, steps = 0;
    for (let i = 0; i < 3; i++) { const part = all / ns[i]; sum += cs[i] * part * modInv(part, ns[i]); yield ++steps; }
    const cube = sum % all, m = cubeRoot(cube); steps++; yield steps; const exact = m * m * m === cube, log = { 'ciphertext 1': cs[0], 'ciphertext 2': cs[1], 'ciphertext 3': cs[2], 'joined by the Chinese Remainder Theorem': cube, 'cube root': m };
    return exact ? won(toText(m), steps, log) : lost('The joined number has no exact cube root. OAEP made three different numbers from one message, so the three ciphertexts do not belong together.', steps, { log, final: true });
  },
};

/* 8. PASSWORD GUESSING: common words with numbers, tried one after another. */
const WORDS = 'password dragon shadow falcon raven master monkey sunshine princess football cricket tiger eagle hunter secret spy agent london dhaka istanbul paris berlin summer winter autumn spring friday monday coffee cookie pepper ginger silver golden diamond crystal phoenix wizard knight pirate ninja samurai thunder lightning storm rocket galaxy planet jupiter mercury saturn apollo zeus athena batman superman pokemon mario sonic guitar piano violin music happy lucky love heart angel devil welcome login admin user guest test hello computer internet keyboard laptop iphone samsung google facebook bangladesh amir rahim karim fatima ayesha michael jessica daniel ashley charlie jordan andrew thomas robert soccer hockey baseball ranger scooter killer buster maggie bailey cooper'.split(' ');
export function* guesses() { for (const w of WORDS) yield w; for (let n = 0; n < 1000; n++) for (const w of WORDS) yield w + n; }
export const LIST = WORDS.length * 1001;
export const password = {
  weak: (secret) => ({ hash: sha256Hex(secret), test(g) { return sha256Hex(g) === this.hash; } }),
  own(secret) { const { salt, rounds, hash } = hashPassword(secret); return { hash, salt, rounds, test: (g) => toHex(stretch(g, salt, rounds)) === hash }; },
  * solve(t) {
    let steps = 0;
    for (const g of guesses()) { steps++; if (t.test(g)) return won(g, steps, { 'stolen hash': t.hash, ...(t.salt && { salt: t.salt }), 'guess that matched': g }); if (t.salt || steps % 20 === 0) yield steps; }
    return lost('The password is not in this list of guesses. A long and unusual password is the best defence.', steps, { final: true });
  },
};

/* 9. TIMING: a check that stops at the first wrong letter tells how many were
   right. The clock is simulated: 1 tick for each compared letter, plus noise. */
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const noise = () => Math.random() * 3;
export const timing = {
  weak: (secret) => ({ length: secret.length, ask(g) { let t = 0; for (let i = 0; i < secret.length; i++) { t++; if (g[i] !== secret[i]) break; } return t + noise(); }, open: (g) => g === secret }),
  own: (secret) => ({ length: secret.length, ask(g) { let t = 0, diff = 0; for (let i = 0; i < secret.length; i++) { t++; diff |= g.charCodeAt(i) ^ secret.charCodeAt(i); } return t + noise(); }, open: (g) => g === secret }),
  * solve(t) {
    let known = '', steps = 0; const bars = [];
    for (let at = 0; at < t.length; at++) {
      const time = []; for (const ch of ALPHABET) { const g = (known + ch).padEnd(t.length, '*'); let sum = 0; for (let i = 0; i < 220; i++) { sum += t.ask(g); steps++; } time.push(sum / 220); yield steps; }
      if (at === t.length - 1) { const hit = [...ALPHABET].find((ch) => t.open(known + ch)); bars.push({ time, pick: hit ? ALPHABET.indexOf(hit) : time.indexOf(Math.max(...time)) }); known += hit ?? ALPHABET[bars.at(-1).pick]; break; }
      const pick = time.indexOf(Math.max(...time)); bars.push({ time, pick }); known += ALPHABET[pick];
    }
    return t.open(known) ? won(known, steps, { 'measurements for each letter': 220, 'letters found one by one': known }, { bars }) : lost(`Every answer took the same time, so the enemy only collected noise. Their best guess was ${known}, and it is wrong.`, steps, { bars, final: true });
  },
};

export const ATTACKS = { fermat, wiener, rho, babyGiant, nonce, padding, hastad, password, timing };

// Runs an attack to its end. Used by the tests and for small jobs.
export function finish(gen, ms = Infinity) { const t = performance.now(); for (;;) { const { value, done } = gen.next(); if (done) return value; if (performance.now() - t > ms) return { broken: false, timeout: true, steps: value }; } }

// The puzzle: two primes for a person to find.
const LEVELS = [[11, 48], [41, 100], [101, 320], [331, 999]];
export function puzzle(level) { const [lo, hi] = LEVELS[Math.min(level, LEVELS.length - 1)], pick = () => { for (;;) { const n = lo + Number(randomBelow(BigInt(hi - lo))); if (millerRabin(BigInt(n), 8)) return n; } }; const p = pick(); let q = pick(); while (q === p) q = pick(); return { n: p * q, level: Math.min(level, LEVELS.length - 1), last: LEVELS.length - 1 }; }
