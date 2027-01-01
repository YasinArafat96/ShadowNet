/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 8  ·  MESSAGE AUTHENTICATION CODE  ·  part 1 of 2           ║
   ║  HMAC-SHA256 written from scratch (RFC 2104).                            ║
   ║  HMAC(K, m) = H( (K ⊕ opad) ‖ H( (K ⊕ ipad) ‖ m ) )                      ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { sha256 } from './sha256.js';
import { utf8, toHex, concat } from './bytes.js';

export function hmac(key, message) {
  let k = typeof key === 'string' ? utf8(key) : key;
  const m = typeof message === 'string' ? utf8(message) : message;
  if (k.length > 64) k = sha256(k);
  const inner = new Uint8Array(64).fill(0x36);
  const outer = new Uint8Array(64).fill(0x5c);
  for (let i = 0; i < k.length; i++) { inner[i] ^= k[i]; outer[i] ^= k[i]; }
  return sha256(concat(outer, sha256(concat(inner, m))));
}
export const hmacHex = (key, message) => toHex(hmac(key, message));

// Compares two tags without stopping at the first difference. A normal ===
// leaks, through timing, how many characters an attacker guessed correctly.
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
