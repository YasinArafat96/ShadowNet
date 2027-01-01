/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 3  ·  PASSWORD HASHING AND SALTING  ·  part 2 of 2          ║
   ║  Unique 128-bit salt per password + thousands of HMAC-SHA256 rounds      ║
   ║  (PBKDF2 construction, RFC 8018, written from scratch).                  ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { hmac, safeEqual } from './hmac.js';
import { concat, fromHex, randomHex, toHex, utf8 } from './bytes.js';

export const ROUNDS = 12000;

export function stretch(password, saltHex, rounds = ROUNDS) {
  const key = utf8(password);
  let u = hmac(key, concat(fromHex(saltHex), new Uint8Array([0, 0, 0, 1])));
  const out = u.slice();
  for (let i = 1; i < rounds; i++) {
    u = hmac(key, u);
    for (let j = 0; j < 32; j++) out[j] ^= u[j];
  }
  return out;
}

export function hashPassword(password, trace) {
  const salt = randomHex(16); // 16 bytes = 128-bit salt, different for every password
  const hash = toHex(stretch(password, salt));
  trace?.('SHA-256', 'Password salted and hashed', { salt, rounds: ROUNDS, hash });
  return { salt, rounds: ROUNDS, hash };
}

export const verifyPassword = (password, rec) => safeEqual(toHex(stretch(password, rec.salt, rec.rounds)), rec.hash);
