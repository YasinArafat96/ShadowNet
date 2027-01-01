// Checks our from-scratch code against Node's own crypto and published vectors.
// Node's crypto module appears ONLY in this test file, as the referee.
import test from 'node:test';
import assert from 'node:assert/strict';
import nodeCrypto from 'node:crypto';
import * as C from '../shared/crypto/index.js';
import * as A from '../shared/crypto/cryptanalysis.js';

test('SHA-256 matches the reference for 300 lengths', () => {
  assert.equal(C.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  for (let i = 0; i < 300; i++) { const b = C.randomBytes(i); assert.equal(C.sha256Hex(b), nodeCrypto.createHash('sha256').update(b).digest('hex')); }
});
test('HMAC-SHA256 and password stretching match the reference', () => {
  for (const n of [1, 32, 64, 65, 200]) { const k = C.randomBytes(n), m = C.randomBytes(n * 3); assert.equal(C.hmacHex(k, m), nodeCrypto.createHmac('sha256', k).update(m).digest('hex')); }
  const s = C.randomHex(16);
  assert.equal(C.toHex(C.stretch('p@ss', s, 500)), nodeCrypto.pbkdf2Sync('p@ss', Buffer.from(s, 'hex'), 500, 32, 'sha256').toString('hex'));
});
test('RSA-2048 round trip, and OpenSSL can decrypt what we encrypt', async () => {
  const t0 = performance.now(), k = await C.rsaGenerate(2048); console.log('  RSA keygen ms', Math.round(performance.now() - t0));
  const long = 'সেফহাউস 7 — '.repeat(60);
  for (const m of ['', 'RAVEN', long]) assert.equal(C.rsaDecrypt(C.rsaEncrypt(m, k.pub), k.priv), m);
  assert.notDeepEqual(C.rsaEncrypt('x', k.pub), C.rsaEncrypt('x', k.pub));
  const b = (n) => Buffer.from(C.bigToBytes(n)).toString('base64url'), v = k.priv;
  const jwk = nodeCrypto.createPrivateKey({ format: 'jwk', key: { kty: 'RSA', n: b(v.n), e: b(v.e), d: b(v.d), p: b(v.p), q: b(v.q), dp: b(v.dp), dq: b(v.dq), qi: b(v.qi) } });
  const c = Buffer.from(C.bigToBytes(C.hexToBig(C.rsaEncrypt('RAVEN', k.pub)[0]), 256));
  assert.equal(nodeCrypto.privateDecrypt({ key: jwk, padding: nodeCrypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, c).toString(), 'RAVEN');
  assert.deepEqual(C.rsaPrivFromText(C.rsaPrivToText(v)), v);
});
test('ElGamal group is a real safe prime, and round trips', () => {
  assert.ok(C.millerRabin(C.P)); assert.ok(C.millerRabin(C.Q)); assert.equal(C.modPow(C.G, C.Q, C.P), 1n);
  const k = C.elgamalGenerate();
  for (const m of ['', 'Dead drop', 'ড্রপ '.repeat(300)]) assert.equal(C.elgamalDecrypt(C.elgamalEncrypt(m, k.pub), k.priv), m);
  const w = C.wrapWithPassphrase('secret', 'pw'); assert.equal(C.unwrapWithPassphrase(w, 'pw'), 'secret'); assert.throws(() => C.unwrapWithPassphrase(w, 'no'));
});
test('ECDSA seals verify in OpenSSL and reject changes', () => {
  const k = C.eccGenerate(), s = C.ecdsaSign('hello', k.priv);
  assert.ok(C.ecdsaVerify('hello', s, k.pub)); assert.ok(!C.ecdsaVerify('hellp', s, k.pub));
  const b = (h) => Buffer.from(C.bigToBytes(h, 32));
  const key = nodeCrypto.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'secp256k1', x: b(k.pub.x).toString('base64url'), y: b(k.pub.y).toString('base64url') } });
  assert.ok(nodeCrypto.verify('sha256', Buffer.from('hello'), { key, dsaEncoding: 'ieee-p1363' }, Buffer.concat([b(C.hexToBig(s.r)), b(C.hexToBig(s.s))])));
});
test('Shamir: any 3 of 5 shares work, 2 do not', () => {
  const s = C.randomBelow(1n << 256n), sh = C.splitSecret(s, 3, 5);
  assert.equal(C.joinShares([sh[4], sh[0], sh[2]]), s); assert.notEqual(C.joinShares([sh[0], sh[1]]), s);
});
test('Cover text decodes to the identical ciphertext', () => {
  const k = C.elgamalGenerate(), c = C.elgamalEncrypt('Pier 9. '.repeat(50), k.pub);
  for (const t of Object.keys(C.THEMES)) { for (const s of C.THEMES[t].slots) assert.equal(new Set(s).size, 16); assert.deepEqual(C.fromCoverText(C.toCoverText(c, t), t), c); }
  console.log('  sample:', C.toCoverText(c, 'cargo')[0], C.toCoverText(c, 'culinary')[1], C.toCoverText(c, 'itinerary')[0]);
});
test('Analysis lab: every attack breaks the weak target and fails against ShadowNet', async () => {
  const pair = await C.rsaGenerate(2048), ec = C.eccGenerate(), by = 'ab12', seal = (digest) => ({ digest, sig: { by, ...C.ecdsaSign(C.canonical({ use: 'hidden picture', digest, by }), ec.priv) } });
  const me = { rsa: C.rsaPubToJson(pair.pub), elgamal: { y: C.bigToHex(C.elgamalGenerate().pub.y) }, ecc: C.eccPubToJson(ec.pub), seals: [seal('aa'.repeat(32)), seal('bb'.repeat(32))] };
  const secrets = { fermat: 'Meet at pier 9', wiener: 'KESTREL', rho: 'OWL', babyGiant: 'FOX', nonce: 'Meet at the pier.', padding: '0471', hastad: 'The boat leaves at two', password: 'falcon77', timing: 'LAMP9' };
  for (const [name, a] of Object.entries(A.ATTACKS)) {
    for (let i = 0; i < 3; i++) { const t = performance.now(), r = A.finish(a.solve(a.weak(secrets[name], undefined, me))); assert.ok(r.broken, name); if (name === 'nonce') assert.match(r.secret, /Forged/); else assert.equal(r.secret, secrets[name], name); if (!i) console.log('  ', name, r.steps, 'steps', Math.round(performance.now() - t), 'ms'); }
    const t = performance.now(), h = A.finish(a.solve(a.own(secrets[name], me)), 1500); assert.equal(h.broken, false, name + ' broke ShadowNet'); console.log('   own', name, h.steps, h.timeout ? 'time limit' : 'finished', Math.round(performance.now() - t), 'ms');
  }
  assert.throws(() => A.rho.weak('a very long secret'));
});
