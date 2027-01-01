import * as C from '../../../shared/crypto/index.js';
import { SECTORS } from '../../../shared/sectors.js';
import { raise, record } from '../audit.js';
import { config } from '../config.js';
import * as kmm from '../kmm.js';
import { fail } from '../lock.js';
import { blank } from './contingency.js';
import { sendNotice, sendOtp } from '../mailer.js';
import { Challenge, Contingency, User } from '../models.js';
import * as sessions from '../session.js';
import { blindIndex, get, laneTag, list, put, tokenMac } from '../vault.js';

const need = (ok, message) => { if (!ok) throw fail(400, message); };
export const checkPassword = (pw, name = 'Password') => need(typeof pw === 'string' && pw.length >= 10 && pw.length <= 128 && /[a-z]/i.test(pw) && /\d/.test(pw), `${name} needs at least 10 characters with letters and numbers.`);
const text = (v, max = 120) => String(v ?? '').trim().slice(0, max);

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 1  ·  REGISTRATION MODULE                                   ║
   ║  REQUIREMENT 2  ·  ALL USER INFORMATION IS ENCRYPTED BEFORE STORAGE      ║
   ║  Username, email, contact, codename, agency contact, handler and sector  ║
   ║  are each encrypted with the operative's own RSA public key.             ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
export async function register(input, trace, { role = 'operative', status = 'pending', dossier = {} } = {}) {
  const username = text(input.username, 24), email = text(input.email, 120).toLowerCase();
  need(/^[a-z0-9_.-]{3,24}$/i.test(username), 'Alias must be 3 to 24 letters, numbers, dots or dashes.');
  need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email address. Your access codes are sent there.');
  need(text(input.codename), 'Enter a codename.');
  need(SECTORS[input.sector], 'Choose a sector from the list.');
  checkPassword(input.password);
  checkPassword(input.duress, 'Second password');
  need(input.password !== input.duress, 'The two passwords must be different.');

  const usernameIdx = blindIndex('username', username), emailIdx = blindIndex('email', email);
  if (await User.countDocuments({ usernameIdx })) throw fail(409, 'That alias is already in use.');
  if (await User.countDocuments({ emailIdx })) throw fail(409, 'That email is already registered.');

  let handlerId = null;
  if (role === 'operative') {
    const h = await get(User, { usernameIdx: blindIndex('username', text(input.handler) || 'control') });
    need(h?.role === 'handler' && h.status === 'active', 'No handler uses that call sign.');
    handlerId = h._id;
  }
  let cardPub = null;
  if (input.cardPub) {
    cardPub = { n: String(input.cardPub.n), e: String(input.cardPub.e) };
    need(/^[0-9a-f]{500,512}$/.test(cardPub.n) && cardPub.e === '10001', 'The keycard is not a valid RSA-2048 key.');
  }

  const _id = C.randomHex(8), now = Date.now();
  // Requirement 5: the KMM makes this operative's key pairs
  const keys = await kmm.generate(_id, kmm.KINDS, trace);
  const pub = C.rsaPubFromJson(keys.RSA.pub);
  await put(User, {
    _id, role, status, usernameIdx, emailIdx, handlerId, cardPub,
    // >>> REQUIREMENT 2: encrypted here, BEFORE the row is saved <<<
    enc: kmm.rsaSeal({ username, email, contact: text(input.contact), codename: text(input.codename, 30), agencyContact: text(input.agencyContact), handlerBinding: text(input.handler) || 'control', sector: input.sector }, pub, trace),
    dossier: kmm.rsaSeal({ safehouse: '', extraction: 'standby', frequency: '', threat: 'green', notes: '', ...dossier }, pub),
    rsaKid: keys.RSA._id,
    // >>> REQUIREMENT 3: only salted hashes are stored <<<
    pw: C.hashPassword(input.password, trace),
    // >>> FEATURE 2: the duress password has its own salt and hash <<<
    duress: C.hashPassword(input.duress),
    failed: 0, lockUntil: 0, createdAt: now, updatedAt: now,
  }, trace);
  await put(Contingency, await blank(_id));
  await record('REGISTRATION', `New ${role} registered. Status: ${status}.`, { actor: _id });
  // REQUIREMENT 11: a new operative stays locked out until a handler approves.
  if (status === 'pending') await raise('ACCESS REQUEST', `${text(input.codename, 30)} asks to join from ${input.sector}. Approve or decline the request in the command console.`, { actor: _id, forHandler: handlerId });
  return _id;
}

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 1  ·  LOGIN MODULE   (factor 1 of 2: the password)          ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
const maskEmail = (e) => e.replace(/^(.).*(@.*)$/, '$1•••••$2');

// The alias or the email works. An alias can never contain an @ sign.
const findUser = (name, trace) => get(User, name.includes('@') ? { emailIdx: blindIndex('email', name) } : { usernameIdx: blindIndex('username', name) }, trace);
const newCode = () => String(C.randomBelow(1000001n) - 1n).padStart(6, '0');

export async function login({ username, password }, req) {
  const wrong = fail(401, 'Alias or password is incorrect.');
  if (typeof username !== 'string' || typeof password !== 'string' || !username || password.length > 128) throw wrong;
  const user = await findUser(username, req.trace);
  if (!user) { C.stretch(password, '00'.repeat(16)); C.stretch(password, '11'.repeat(16)); throw wrong; } // same delay for unknown names
  if (user.lockUntil > Date.now()) throw fail(429, `Too many wrong passwords. Try again in ${Math.ceil((user.lockUntil - Date.now()) / 60e3)} min.`);

  // Both hashes are always calculated, so timing does not show which one matched.
  const real = C.verifyPassword(password, user.pw), duress = C.verifyPassword(password, user.duress);
  if (!real && !duress) {
    user.failed++;
    if (user.failed >= 5) { user.failed = 0; user.lockUntil = Date.now() + 5 * 60e3; await raise('ACCOUNT LOCKED', 'Five wrong passwords in a row. The account is locked for 5 minutes.', { actor: user._id, forHandler: user.handlerId }); }
    await put(User, user);
    throw wrong;
  }
  req.trace?.('SHA-256', 'Password hashed again with the stored salt and compared', { salt: user.pw.salt, rounds: user.pw.rounds, status: 'MATCH' });
  if (user.status === 'pending') throw fail(403, 'Your registration is waiting for handler approval.');
  if (user.status !== 'active') throw fail(403, 'This account has been suspended by a handler.');
  if (user.failed) { user.failed = 0; await put(User, user); }

  /* ┌────────────────────────────────────────────────────────────────────────┐
     │  FEATURE 2  ·  DURESS PASSWORD ("PANIC MODE")                          │
     │  The person forcing the login sees nothing unusual. The handler gets   │
     │  a DURESS TRIGGERED alert and all real sessions are cancelled.         │
     └────────────────────────────────────────────────────────────────────────┘ */
  if (duress) {
    const { codename, sector } = await kmm.rsaOpen(user.enc, user.rsaKid, ['codename', 'sector']);
    await sessions.revokeAll(user._id);
    await raise('DURESS TRIGGERED', `${codename} signed in with the duress password from sector ${sector}. A decoy desk is being shown to the captor.`, { severity: 'critical', actor: user._id, forHandler: user.handlerId });
  }
  const _id = C.randomHex(16);
  await put(Challenge, { _id, userId: user._id, lane: laneTag(_id, duress ? 'decoy' : 'real'), fp: sessions.fingerprint(req), otp: null, nonce: null, attempts: 0, expiresAt: Date.now() + config.otpMs });
  const { email } = await kmm.rsaOpen(user.enc, user.rsaKid, ['email']);
  return { challenge: _id, email: maskEmail(email), methods: user.cardPub ? ['otp', 'keycard'] : ['otp'] };
}

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 4  ·  TWO-STEP AUTHENTICATION   (factor 2 of 2)             ║
   ║   Option A: a 6-digit code sent to the operative's email                 ║
   ║   Option B: RSA challenge. The server encrypts a random number with the  ║
   ║             keycard public key. Only the private key on the operative's  ║
   ║             own device can read it and answer.                            ║
   ║  No session exists until verifySecondFactor() succeeds.                  ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
async function openChallenge(id, req, use = 'login') {
  const ch = typeof id === 'string' && await get(Challenge, id);
  if (!ch || ch.expiresAt < Date.now() || ch.fp !== sessions.fingerprint(req)) throw fail(401, 'This sign-in expired. Start again.');
  // A password-reset code must never open a session, and the other way round.
  if ((ch.lane === laneTag(ch._id, 'reset')) !== (use === 'reset')) throw fail(401, 'This sign-in expired. Start again.');
  return ch;
}
export async function beginSecondFactor({ challenge, method }, req) {
  const ch = await openChallenge(challenge, req);
  const user = await get(User, ch.userId);
  if (method === 'keycard') {
    need(user.cardPub, 'No keycard is registered for this account.');
    const nonce = C.randomHex(32);
    ch.nonce = tokenMac(`${ch._id}|${nonce}`);
    await put(Challenge, ch);
    const cipher = C.rsaEncrypt(nonce, C.rsaPubFromJson(user.cardPub), req.trace, '2FA nonce');
    return { cipher };
  }
  const code = newCode();
  ch.otp = tokenMac(`${ch._id}|${code}`); // only a keyed hash of the code is stored
  await put(Challenge, ch);
  req.trace?.('HMAC', 'One-time code created, only its HMAC is stored', { 'stored tag': ch.otp });
  const { email } = await kmm.rsaOpen(user.enc, user.rsaKid, ['email']);
  return { send: () => sendOtp(email, code) };
}
export async function verifySecondFactor({ challenge, code, answer }, req, res) {
  const ch = await openChallenge(challenge, req);
  const good = (ch.otp && C.safeEqual(tokenMac(`${ch._id}|${String(code ?? '').trim()}`), ch.otp)) || (ch.nonce && C.safeEqual(tokenMac(`${ch._id}|${answer}`), ch.nonce));
  if (!good) {
    if (++ch.attempts >= 5) { await Challenge.deleteOne({ _id: ch._id }); throw fail(401, 'Too many wrong codes. Start the sign-in again.'); }
    await put(Challenge, ch);
    throw fail(401, `That code is not correct. ${5 - ch.attempts} tries left.`);
  }
  await Challenge.deleteOne({ _id: ch._id }); // each challenge works once
  req.trace?.('2FA', 'Second factor accepted', { method: answer ? 'RSA challenge-response' : 'email code', status: 'VERIFIED' });
  const decoy = ch.lane === laneTag(ch._id, 'decoy');
  await sessions.start(req, res, ch.userId, decoy ? 'decoy' : 'real');
  if (!decoy) await record('SIGN IN', `Two-step sign-in completed with ${answer ? 'keycard' : 'email code'}.`, { actor: ch.userId });
  return { ok: true };
}

export async function changePassword(user, { current, next, which }, trace) {
  if (!C.verifyPassword(String(current ?? ''), user.pw)) throw fail(401, 'Your current password is not correct.');
  checkPassword(next, 'New password');
  const other = which === 'duress' ? user.pw : user.duress;
  need(!C.verifyPassword(next, other), 'The real and duress passwords must be different.');
  user[which === 'duress' ? 'duress' : 'pw'] = C.hashPassword(next, trace);
  await put(User, user, trace);
  await record('PASSWORD CHANGED', 'A password was replaced and salted again.', { actor: user._id });
}

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 17  ·  FORGOT PASSWORD                                            ║
   ║  A 6-digit code goes to the account's email. Only its HMAC is stored.    ║
   ║  - The answer is the same if the account does not exist.                 ║
   ║  - A reset code can never be used to sign in (it has its own lane tag).  ║
   ║  - 5 tries for each code, one code per minute for each account.          ║
   ║  - After a reset every session ends and the handler gets an alert.       ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
export async function beginReset({ username }, req) {
  need(typeof username === 'string' && username.trim() && username.length <= 120, 'Enter your alias or email.');
  const found = await findUser(username), now = Date.now();
  let user = found && ['active', 'pending'].includes(found.status) ? found : null;
  // Only the server window shows the reason. The website must not tell strangers.
  const say = (text) => console.log(`[password reset] ${text}`);
  if (!found) say('No code sent: no account has that alias or email.');
  else if (!user) say(`No code sent: this account is ${found.status}.`);
  if (user) {
    const open = (await list(Challenge, { userId: user._id })).filter((c) => !c._tampered && c.lane === laneTag(c._id, 'reset'));
    if (open.some((c) => c.expiresAt - config.otpMs > now - 60e3)) { user = null; say('No new code sent: one was sent less than a minute ago. That code still belongs to the earlier page.'); }
  }
  const _id = C.randomHex(16), code = newCode();
  // Unknown accounts get a row too, so both cases look the same from outside.
  await put(Challenge, { _id, userId: user?._id ?? null, lane: laneTag(_id, 'reset'), fp: sessions.fingerprint(req), otp: tokenMac(`${_id}|${code}`), nonce: null, attempts: 0, expiresAt: now + config.otpMs });
  if (user) {
    const { email } = await kmm.rsaOpen(user.enc, user.rsaKid, ['email']);
    // Nobody waits for Gmail here: the waiting time would show that the account exists.
    sendOtp(email, code, 'password reset').then((r) => r.delivered === 'email' && say(`Gmail accepted the code for ${maskEmail(email)}.`)).catch((e) => say(`No code sent: ${e.message}`));
  }
  return { challenge: _id };
}
export async function finishReset({ challenge, code, password }, req) {
  checkPassword(password, 'New password');
  const ch = await openChallenge(challenge, req, 'reset');
  if (ch.attempts >= 5) throw fail(401, 'Too many wrong codes. Ask for a new code.');
  const user = C.safeEqual(tokenMac(`${ch._id}|${String(code ?? '').trim()}`), ch.otp) && ch.userId ? await get(User, ch.userId) : null;
  if (!user || !['active', 'pending'].includes(user.status)) {
    ch.attempts++; await put(Challenge, ch);
    throw fail(401, ch.attempts >= 5 ? 'Too many wrong codes. Ask for a new code.' : `That code is not correct. ${5 - ch.attempts} tries left.`);
  }
  // It must differ from the duress password. The message does not say why.
  need(!C.verifyPassword(password, user.duress), 'This password cannot be used. Choose a different one.');
  await Challenge.deleteOne({ _id: ch._id }); // each code works once
  // >>> REQUIREMENT 3: a new salt and a new hash <<<
  Object.assign(user, { pw: C.hashPassword(password, req.trace), failed: 0, lockUntil: 0, updatedAt: Date.now() });
  await put(User, user, req.trace);
  await sessions.revokeAll(user._id);
  const { email, codename } = await kmm.rsaOpen(user.enc, user.rsaKid, ['email', 'codename']);
  await record('PASSWORD RESET', 'The password was replaced with an email code.', { actor: user._id });
  await raise('PASSWORD RESET', `${codename} replaced a forgotten password with an email code. Ask them if it was really them.`, { actor: user._id, forHandler: user.handlerId });
  sendNotice(email, 'Your password was changed', 'Your ShadowNet password was replaced with an email code, and every open session was signed out. If this was not you, tell your handler now.').catch((e) => console.error('Notice:', e.message));
}
