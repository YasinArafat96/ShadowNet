/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 3  ·  HIDDEN PICTURES: THE ENGINE                                 ║
   ║  1. The message is encrypted with ElGamal. The key comes from the        ║
   ║     passphrase (REQUIREMENT 9: no symmetric cipher is used).             ║
   ║  2. The passphrase also chooses WHICH colour values carry the bits. They ║
   ║     are scattered over the whole picture. There is no marker to find.    ║
   ║  3. A colour value only moves by +1 or -1, chosen at random.             ║
   ║  4. A picture always has two slots, "even" and "odd". The second one     ║
   ║     holds a harmless message or pure noise. Nobody can tell which.       ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { bytesToBig, bigToBytes, bigToHex, concat, fromUtf8, randomBytes, toHex, utf8 } from './bytes.js';
import { elgamalDecryptBytes, elgamalEncryptBytes, keyFromPassphrase } from './elgamal.js';
import { hmac } from './hmac.js';
import { stretch } from './password.js';
import { sha256, sha256Hex } from './sha256.js';

const BLOCK = 512, CHUNK = 240, SALT = 16; // one ElGamal block is a (256 bytes) and b (256 bytes)
const SIZES = [4, 10, 22]; // every message is filled up to one of three sizes, so its length stays secret
export const MAX_CONTENT = SIZES.at(-1) * CHUNK - 14;
export const samples = (w, h) => w * h * 3; // red, green and blue values, never the alpha value

/* ---- WHERE the bits go: a shuffled list made from the passphrase ----------- */
function* places(seed, slot, half) {
  const deck = Uint32Array.from({ length: half }, (_, i) => i); // Fisher-Yates shuffle, one step for each bit
  for (let i = 0, n = 0, pool = null; i < half; i++, n = (n + 1) % 8) {
    if (n === 0) pool = hmac(seed, `${slot}|${i / 8}`); // HMAC gives 8 random numbers at a time
    const r = ((pool[n * 4] << 24) | (pool[n * 4 + 1] << 16) | (pool[n * 4 + 2] << 8) | pool[n * 4 + 3]) >>> 0, j = i + (r % (half - i));
    const pick = deck[j]; deck[j] = deck[i];
    yield pick * 2 + slot;
  }
}
const seedOf = (pass, w, h) => stretch(pass, sha256Hex(`shadownet/pixels/${w}x${h}`).slice(0, 32));

/* ---- WHAT is hidden: a small JSON part and, for photos, raw bytes ---------- */
export function pack(info, bin = new Uint8Array()) { const j = utf8(JSON.stringify(info)); return concat(new Uint8Array([j.length >> 8, j.length & 255]), j, bin); }
export function unpack(bytes) { const n = (bytes[0] << 8) | bytes[1]; return { info: JSON.parse(fromUtf8(bytes.slice(2, 2 + n))), bin: bytes.slice(2 + n) }; }

function seal(content, pass, blocks, trace) {
  const plain = new Uint8Array(blocks * CHUNK), salt = randomBytes(SALT);
  plain.set([(content.length >> 8) & 255, content.length & 255], 0); plain.set(sha256(content).slice(0, 12), 2); plain.set(content, 14);
  const { pub } = keyFromPassphrase(pass, toHex(salt));
  // >>> REQUIREMENT 9: ElGamal encryption, from scratch <<<
  const cipher = elgamalEncryptBytes(plain, pub, trace, 'hidden message');
  return concat(salt, ...cipher.flatMap(({ a, b }) => [bigToBytes(BigInt('0x' + a), 256), bigToBytes(BigInt('0x' + b), 256)]));
}

/* HIDE. Gives back a "film": a sorted list of positions and the bit for each one.
   messages: one or two of { content, pass }. */
export function expose(messages, w, h, trace) {
  if (messages.length === 2 && messages[0].pass === messages[1].pass) throw new Error('The two passphrases must be different.');
  const longest = Math.max(...messages.map((m) => m.content.length)), blocks = SIZES.find((s) => s * CHUNK - 14 >= longest), half = Math.floor(samples(w, h) / 2);
  if (!blocks) throw new Error('This is too much to hide. Make it shorter or smaller.');
  const bits = (SALT + blocks * BLOCK) * 8;
  if (bits > half * 0.5) throw new Error('The picture is too small for this message.');
  const first = randomBytes(1)[0] & 1, film = new Int8Array(samples(w, h)).fill(-1); // the real message takes a random slot
  for (let i = 0; i < 2; i++) {
    const m = messages[i], slot = i ? 1 - first : first, data = m ? seal(m.content, m.pass, blocks, trace) : randomBytes(bits / 8), walk = places(m ? seedOf(m.pass, w, h) : randomBytes(32), slot, half);
    for (let b = 0; b < bits; b++) film[walk.next().value] = (data[b >> 3] >> (7 - (b & 7))) & 1;
  }
  trace?.('LSB', 'Bits scattered by a passphrase-made shuffle', { 'bits in each slot': bits, 'colour values available': samples(w, h), 'slots used': '2 (always)' });
  return film;
}

const offset = (s) => Math.floor(s / 3) * 4 + (s % 3);
/* Puts the film into the pixels. Returns how many colour values changed. */
export function develop(data, film) {
  let changed = 0, used = 0, coin = randomBytes(4096), c = 0;
  for (let s = 0; s < film.length; s++) {
    if (film[s] < 0) continue;
    const p = offset(s), v = data[p]; used++;
    if ((v & 1) === film[s]) continue;
    if (c === coin.length) { coin = randomBytes(4096); c = 0; }
    data[p] = v === 0 ? 1 : v === 255 ? 254 : v + (coin[c++] & 1 ? 1 : -1); changed++;
  }
  return { used, changed };
}

/* READ. Returns { info, bin }, or null: a wrong passphrase and a clean picture
   look exactly the same, so nobody can prove that a message exists. */
export function reveal(data, w, h, pass, trace) {
  const half = Math.floor(samples(w, h) / 2), seed = seedOf(pass, w, h);
  for (const slot of [0, 1]) {
    const walk = places(seed, slot, half), take = (n) => { const out = new Uint8Array(n); for (let b = 0; b < n * 8; b++) out[b >> 3] |= (data[offset(walk.next().value)] & 1) << (7 - (b & 7)); return out; };
    if (half < (SALT + SIZES[0] * BLOCK) * 8) return null;
    const { priv } = keyFromPassphrase(pass, toHex(take(SALT)));
    const block = () => { const raw = take(BLOCK), out = elgamalDecryptBytes([{ a: bigToHex(bytesToBig(raw.slice(0, 256))), b: bigToHex(bytesToBig(raw.slice(256))) }], priv); if (out.length !== CHUNK) throw new Error('wrong key'); return out; };
    let head; try { head = block(); } catch { continue; }
    const size = (head[0] << 8) | head[1], blocks = Math.ceil((size + 14) / CHUNK);
    if (!size || size > MAX_CONTENT) continue;
    let content = null;
    try { const rest = []; for (let i = 1; i < blocks; i++) rest.push(block()); content = concat(head, ...rest).slice(14, 14 + size); } catch { /* damaged */ }
    if (!content || toHex(sha256(content).slice(0, 12)) !== toHex(head.slice(2, 14))) throw new Error('A message was here, but the picture was damaged. Somebody edited, resized or compressed it.');
    trace?.('ElGamal', 'Hidden message decrypted with the passphrase key', { blocks, slot: slot ? 'odd' : 'even', status: 'VERIFIED' });
    return unpack(content);
  }
  return null;
}

/* A film as text for the drop: one byte for each used position (gap * 2 + bit). */
export function filmToText(film) {
  const out = []; let last = -1;
  for (let s = 0; s < film.length; s++) { if (film[s] < 0) continue; let gap = s - last - 1; while (gap >= 127) { out.push(254); gap -= 127; } out.push(gap * 2 + film[s]); last = s; }
  let text = ''; for (let i = 0; i < out.length; i += 3000) text += String.fromCharCode(...out.slice(i, i + 3000));
  return btoa(text);
}
export function filmFromText(text, w, h) {
  const raw = atob(text), film = new Int8Array(samples(w, h)).fill(-1); let s = -1;
  for (let i = 0; i < raw.length; i++) { const v = raw.charCodeAt(i); if (v >= 254) { s += 127; continue; } s += (v >> 1) + 1; if (s >= film.length) throw new Error('This film is damaged.'); film[s] = v & 1; }
  return film;
}

/* EXTRA 3 (continued): brightness of 8 x 6 areas. It is signed together with the
   message, so painting over a part of the picture is noticed. */
export function fingerprint(data, w, h) {
  const out = [];
  for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { let sum = 0, n = 0; for (let y = Math.floor((j * h) / 6); y < Math.floor(((j + 1) * h) / 6); y++) for (let x = Math.floor((i * w) / 8); x < Math.floor(((i + 1) * w) / 8); x++) { const p = (y * w + x) * 4; sum += data[p] + data[p + 1] + data[p + 2]; n += 3; } out.push(Math.round(sum / n)); }
  return toHex(Uint8Array.from(out));
}
export const samePicture = (a, b) => a.length === b.length && a.match(/../g).every((x, i) => Math.abs(parseInt(x, 16) - parseInt(b.substr(i * 2, 2), 16)) <= 1);

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 19  ·  ENEMY SCANNER (steganalysis)                               ║
   ║  Test 1 looks for the known marker of a hiding tool.                     ║
   ║  Test 2 is Sample Pair Analysis (Dumitrescu, Wu, Wang 2003). Overwriting ║
   ║  lowest bits disturbs the balance between neighbour pixels, and this     ║
   ║  test estimates how much of each area was overwritten.                   ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
function pairs(data, w, x0, y0, x1, y1) {
  let X = 0, Y = 0, K = 0, N = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x + 1 < x1; x++) for (let c = 0; c < 3; c++) {
    const u = data[(y * w + x) * 4 + c], v = data[(y * w + x + 1) * 4 + c]; N++;
    if (u >> 1 === v >> 1) K++;
    if (v & 1 ? u > v : u < v) X++;
    if (v & 1 ? u < v : u > v) Y++;
  }
  const a = 2 * K, b = 2 * (2 * X - N), c = Y - X, d = b * b - 4 * a * c;
  if (!a) return 0;
  const roots = d >= 0 ? [(-b + Math.sqrt(d)) / (2 * a), (-b - Math.sqrt(d)) / (2 * a)] : [-b / (2 * a)];
  return Math.min(1, Math.min(...roots.map(Math.abs)));
}
const COLS = 12, ROWS = 24, LIMIT = 0.12;
export function scanPicture(data, w, h) {
  const lsb = (i) => { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | (data[offset(i * 8 + j)] & 1); return b; };
  const marker = String.fromCharCode(lsb(0), lsb(1), lsb(2), lsb(3)) === 'SNET', tiles = [];
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) tiles.push(pairs(data, w, Math.floor((i * w) / COLS), Math.floor((j * h) / ROWS), Math.floor(((i + 1) * w) / COLS), Math.floor(((j + 1) * h) / ROWS)));
  const rows = Array.from({ length: ROWS }, (_, j) => pairs(data, w, 0, Math.floor((j * h) / ROWS), w, Math.floor(((j + 1) * h) / ROWS))), worst = Math.max(...rows);
  return { marker, tiles, cols: COLS, rows: ROWS, bands: rows, worst, found: marker || worst > LIMIT };
}

/* The method of simple hiding tools (and of our own first version): a marker, then
   all bits in a row from the top. Kept to read old pictures and to test the scanner. */
export function hideOldWay(data, bytes) {
  const all = concat(utf8('SNET'), new Uint8Array([24, 16, 8, 0].map((s) => (bytes.length >>> s) & 255)), bytes);
  if (all.length * 8 > (data.length / 4) * 3) throw new Error('The picture is too small for this message.');
  all.forEach((b, i) => { for (let j = 0; j < 8; j++) { const p = offset(i * 8 + j); data[p] = (data[p] & 254) | ((b >> (7 - j)) & 1); } });
}
export function readOldWay(data) {
  const at = (i) => { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | (data[offset(i * 8 + j)] & 1); return b; };
  if (String.fromCharCode(at(0), at(1), at(2), at(3)) !== 'SNET') return null;
  const n = ((at(4) << 24) | (at(5) << 16) | (at(6) << 8) | at(7)) >>> 0;
  return n && (n + 8) * 8 <= (data.length / 4) * 3 ? Uint8Array.from({ length: n }, (_, i) => at(i + 8)) : null;
}
