/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 12  ·  SECURE SESSION MANAGEMENT                            ║
   ║   • Token is signed with HMAC-SHA256, so it cannot be edited             ║
   ║   • Token is bound to the IP address and browser that logged in          ║
   ║   • Lives 15 minutes, renewed only while in use, 8 hours at most         ║
   ║   • Cookie is HttpOnly + SameSite=Strict, so scripts cannot read it      ║
   ║   • Sessions are rows in the database, so they can be cancelled at once  ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { fromB64u, randomHex, safeEqual, sha256Hex, toB64u } from '../../shared/crypto/index.js';
import { config } from './config.js';
import { raise } from './audit.js';
import { Session, User } from './models.js';
import { get, laneTag, list, put, tokenMac } from './vault.js';

const COOKIE = 'shadownet_sid';
const cleanIp = (ip = '') => (ip === '::1' ? '127.0.0.1' : ip.replace('::ffff:', ''));
export const fingerprint = (req) => sha256Hex(`${cleanIp(req.ip)}|${req.headers['user-agent'] ?? ''}`);

const sign = (sid, exp) => { const body = toB64u(JSON.stringify({ sid, exp })); return `${body}.${tokenMac(body)}`; };
const setCookie = (res, token, ms) => res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(ms / 1000)}`);
export const clearCookie = (res) => setCookie(res, '', 0);

export async function open(userId, lane, fp, device) {
  const _id = randomHex(24), now = Date.now(); // new random id AFTER 2FA stops session fixation
  const s = await put(Session, { _id, userId, lane: laneTag(_id, lane), fp, device, createdAt: now, expiresAt: now + config.sessionMs, revoked: false });
  return { session: s, token: sign(_id, s.expiresAt) };
}
export async function start(req, res, userId, lane) {
  const { session, token } = await open(userId, lane, fingerprint(req), (req.headers['user-agent'] ?? '').slice(0, 120));
  setCookie(res, token, config.sessionMs);
  req.trace?.('SESSION', 'Token issued and bound to this device', { 'token (shortened)': token.slice(0, 12) + '…', fingerprint: session.fp, expires: new Date(session.expiresAt).toISOString() });
}

// All checks in one place. The hijack simulator in the lab uses the same function.
export async function validate(token, fp) {
  const [body, mac] = (token ?? '').split('.');
  if (!body || !mac) return { fail: 'No session token' };
  if (!safeEqual(tokenMac(body), mac)) return { fail: 'Token signature is not valid' };
  const { sid, exp } = JSON.parse(fromB64u(body));
  if (exp < Date.now()) return { fail: 'Token expired' };
  const session = await get(Session, sid);
  if (!session || session.revoked || session.expiresAt < Date.now()) return { fail: 'Session was cancelled' };
  if (session.fp !== fp) {
    session.revoked = true;
    await put(Session, session);
    await raise('SESSION HIJACK BLOCKED', 'A session token was used from a different device or network. The session was cancelled.', { severity: 'critical', actor: session.userId });
    return { fail: 'Token was used from a different device. Session cancelled' };
  }
  return { session };
}

const readCookie = (req) => (req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);

export async function requireSession(req, res, next) {
  const { session, fail } = await validate(readCookie(req), fingerprint(req));
  if (fail) { clearCookie(res); return res.status(401).json({ error: fail }); }
  const user = await get(User, session.userId);
  if (!user || user.status !== 'active') { clearCookie(res); return res.status(401).json({ error: 'This account is not active.' }); }
  const now = Date.now();
  // Automatic background refreshes do not count as activity.
  if (req.headers['x-poll'] !== '1' && session.expiresAt - now < config.sessionMs - 60e3 && now - session.createdAt < config.sessionMaxMs) {
    session.expiresAt = now + config.sessionMs;
    await put(Session, session);
    setCookie(res, sign(session._id, session.expiresAt), config.sessionMs);
  }
  res.setHeader('X-Session-Expires', String(session.expiresAt));
  Object.assign(req, { session, user, decoy: session.lane === laneTag(session._id, 'decoy') });
  next();
}

export async function revokeAll(userId) {
  let n = 0;
  for (const s of await list(Session, { userId, revoked: false })) { if (s._tampered) { await Session.deleteOne({ _id: s._id }); continue; } s.revoked = true; await put(Session, s); n++; }
  return n;
}
export async function revoke(session) { session.revoked = true; await put(Session, session); }
