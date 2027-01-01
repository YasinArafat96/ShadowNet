// Small helpers that turn text, bytes, hex and big integers into each other.
// Nothing here is encryption. It is only format conversion.

const enc = new TextEncoder();
const dec = new TextDecoder();

export const utf8 = (s) => enc.encode(s);
export const fromUtf8 = (b) => dec.decode(b);

export const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
export const fromHex = (hex) => {
  if (hex.length % 2) hex = '0' + hex;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
};

export const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};

export const bytesToBig = (bytes) => (bytes.length ? BigInt('0x' + toHex(bytes)) : 0n);
export const bigToBytes = (n, length) => {
  const raw = fromHex(n.toString(16));
  if (length === undefined) return raw;
  if (raw.length > length) throw new Error('Number does not fit in the block');
  const out = new Uint8Array(length);
  out.set(raw, length - raw.length);
  return out;
};
export const bigToHex = (n) => n.toString(16);
export const hexToBig = (h) => BigInt('0x' + h);

// Text <-> URL-safe base64, used only to make session tokens printable.
export const toB64u = (s) => btoa(String.fromCharCode(...utf8(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromB64u = (s) => fromUtf8(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

// RANDOMNESS NOTE (good viva answer):
// getRandomValues() is NOT an encryption function. It only asks the operating
// system for unpredictable bits. No program can create true randomness by maths
// alone, so every from-scratch cipher still needs this one entropy source.
export const randomBytes = (n) => {
  const out = new Uint8Array(n);
  globalThis.crypto.getRandomValues(out);
  return out;
};
export const randomHex = (n) => toHex(randomBytes(n));

// Uniform random integer in [1, max) using rejection sampling (no modulo bias).
export const randomBelow = (max) => {
  const bits = max.toString(2).length;
  const size = Math.ceil(bits / 8);
  const extra = BigInt(size * 8 - bits);
  for (;;) {
    const n = bytesToBig(randomBytes(size)) >> extra;
    if (n > 0n && n < max) return n;
  }
};

// The same object always becomes the same string, whatever the key order.
// HMAC and signatures need this, because one different character changes the tag.
export const canonical = (v) => {
  if (v === undefined) return 'null';
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
};
