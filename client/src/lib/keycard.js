/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 4  ·  TWO-STEP AUTHENTICATION  ·  browser half of option B  ║
   ║  The keycard is an RSA-2048 key pair made INSIDE this browser. The       ║
   ║  server only ever receives the public half. The private half is stored   ║
   ║  here, locked with the operative's password (asymmetric wrapping).       ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { rsaDecrypt, rsaGenerate, rsaPrivFromText, rsaPrivToText, rsaPubToJson, sha256Hex, unwrapWithPassphrase, wrapWithPassphrase } from '../../../shared/crypto/index.js';
import { localTrace } from './api.js';

const KEY = 'shadownet.cards';
let memory = {};
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? memory; } catch { return memory; } };
const save = (cards) => { memory = cards; try { localStorage.setItem(KEY, JSON.stringify(cards)); } catch { /* private window: keep it in memory */ } };
const idOf = (name) => sha256Hex('card|' + name.trim().toLowerCase());

export const hasCard = (name) => !!load()[idOf(name)];
export const install = (name, copies) => save({ ...load(), [idOf(name)]: copies });

export async function makeCard() {
  const t = localTrace('Keycard made');
  const pair = await rsaGenerate(2048, t.trace);
  t.done();
  return { pub: rsaPubToJson(pair.pub), secret: rsaPrivToText(pair.priv) };
}
// Two copies always exist, one for each password. So the keycard also works
// under duress, and nothing on this computer shows which password is real.
export const storeCard = (name, card, password, duress) => install(name, [password, duress].map((p) => wrapWithPassphrase(card.secret, p)));

function openCard(name, password) {
  const copies = load()[idOf(name)] ?? [];
  for (const [i, c] of copies.entries()) try { return { i, copies, secret: unwrapWithPassphrase(c, password) }; } catch { /* try the other copy */ }
  throw new Error('The keycard on this device does not open with that password. Use the email code.');
}
// After a password reset the old card is still locked with the old password.
// Then the sign-in page goes straight to the email code.
export const cardOpens = (name, password) => { try { return !!openCard(name, password); } catch { return false; } };
export function answerChallenge(name, password, cipher) {
  const t = localTrace('Keycard challenge');
  const answer = rsaDecrypt(cipher, rsaPrivFromText(openCard(name, password).secret));
  t.trace('RSA', 'Nonce decrypted with the local private key: m = c^d mod n', { ciphertext: cipher[0], nonce: answer });
  t.done();
  return answer;
}
export function rewrap(name, current, next, which) {
  if (!hasCard(name)) return;
  try { const { i, copies, secret } = openCard(name, current); copies[which === 'duress' ? 1 - i : i] = wrapWithPassphrase(secret, next); install(name, copies); } catch { /* card belongs to an older password */ }
}
