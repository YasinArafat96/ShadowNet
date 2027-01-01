// The hidden-picture engine and the scanner. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as X from '../shared/crypto/pixels.js';
import { randomBytes, utf8 } from '../shared/crypto/index.js';
const W = 640, H = 400, noise = () => (Math.random() + Math.random() + Math.random() - 1.5) * 4;
const picture = () => { const d = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < d.length; i++) d[i] = i % 4 === 3 ? 255 : 60 + ((i / 4 / W) | 0) * 0.3 + (i % 4) * 20 + noise(); return d; };
const hidden = (list) => { const d = picture(), before = d.slice(); return { before, d, ...X.develop(d, X.expose(list, W, H)) }; };

test('each passphrase opens its own message; a wrong one finds nothing', () => {
  const photo = randomBytes(900), { d, before } = hidden([{ content: X.pack({ t: 'আসল real' }, photo), pass: 'real pass' }, { content: X.pack({ t: 'harmless' }), pass: 'fake pass' }]);
  const r = X.reveal(d, W, H, 'real pass'); assert.equal(r.info.t, 'আসল real'); assert.deepEqual([...r.bin], [...photo]);
  assert.equal(X.reveal(d, W, H, 'fake pass').info.t, 'harmless'); assert.equal(X.reveal(d, W, H, 'wrong'), null); assert.equal(X.reveal(before, W, H, 'real pass'), null);
  for (let i = 0; i < d.length; i++) if (Math.abs(d[i] - before[i]) > 1) assert.fail('a colour moved by more than 1');
  assert.ok(X.samePicture(X.fingerprint(before, W, H), X.fingerprint(d, W, H)));
});
test('one message and two messages look the same from outside', () => {
  const a = hidden([{ content: X.pack({ t: 'x' }), pass: 'p1' }]), b = hidden([{ content: X.pack({ t: 'x' }), pass: 'p1' }, { content: X.pack({ t: 'y' }), pass: 'p2' }]);
  assert.equal(a.used, b.used);
});
test('a changed picture never gives a wrong message; the film survives as text; limits hold', () => {
  const content = X.pack({ t: 'z'.repeat(700) }), film = X.expose([{ content, pass: 'p1' }], W, H); assert.deepEqual(X.filmFromText(X.filmToText(film), W, H), film);
  const { d } = hidden([{ content, pass: 'p1' }]); for (let i = 0; i < d.length / 30; i++) d[Math.floor(Math.random() * d.length)] ^= 1; let r = null; try { r = X.reveal(d, W, H, 'p1'); } catch (e) { assert.match(e.message, /damaged/); } assert.equal(r, null);
  assert.throws(() => X.expose([{ content, pass: 'a' }, { content, pass: 'a' }], W, H)); assert.throws(() => X.expose([{ content: new Uint8Array(9000), pass: 'a' }], W, H)); assert.throws(() => X.expose([{ content, pass: 'a' }], 60, 60));
});
test('the scanner finds the old way, but not the new way', () => {
  assert.equal(X.scanPicture(picture(), W, H).found, false);
  const old = picture(); X.hideOldWay(old, utf8('{"salt":"00"}'.repeat(300))); assert.equal(X.scanPicture(old, W, H).found, true); assert.ok(X.readOldWay(old));
  const other = picture(); X.hideOldWay(other, randomBytes(4000)); other[0] ^= 1; const s = X.scanPicture(other, W, H); assert.equal(s.marker, false); assert.equal(s.found, true); // found without the marker
  for (let i = 0; i < 3; i++) assert.equal(X.scanPicture(hidden([{ content: X.pack({ t: 'q'.repeat(3000) }), pass: 'p' }]).d, W, H).found, false);
});
