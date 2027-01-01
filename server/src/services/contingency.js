/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 6  ·  DEAD-MAN'S SWITCH ("IF I GO DARK")                        ║
   ║  The operative checks in before the timer reaches zero. If they do not,  ║
   ║  the server decrypts the sealed letters with the operative's key and     ║
   ║  encrypts each one again for the person who should now read it.          ║
   ║                                                                          ║
   ║  Stages:  calm > 25% left > 10% left > grace period > dark               ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { hashPassword, randomHex, verifyPassword } from '../../../shared/crypto/index.js';
import { raise, record } from '../audit.js';
import * as kmm from '../kmm.js';
import { fail } from '../lock.js';
import { sendReminder } from '../mailer.js';
import { Contingency, User } from '../models.js';
import { get, laneTag, list, put } from '../vault.js';
import { people } from './dispatch.js';

const MIN = 60e3, HOUR = 3600e3;
// Interval -> grace period after zero, so that a late agent can still stop it.
const GRACE = { [MIN]: 20e3, [HOUR]: 5 * MIN, [12 * HOUR]: 30 * MIN, [24 * HOUR]: HOUR, [72 * HOUR]: 2 * HOUR };
const dueAt = (c) => c.lastCheckIn + c.intervalMs;

export function stage(c, now = Date.now()) {
  if (!c.armed) return 'off';
  if (c.triggeredAt) return 'dark';
  const left = (dueAt(c) - now) / c.intervalMs;
  return left <= 0 ? 'grace' : left <= 0.1 ? 'red' : left <= 0.25 ? 'low' : 'calm';
}
const shape = (c) => ({ intervalMs: c.intervalMs, lastCheckIn: c.lastCheckIn, dueAt: dueAt(c), graceMs: GRACE[c.intervalMs], armed: c.armed, triggeredAt: c.triggeredAt });

export async function blank(userId) {
  return { _id: userId, intervalMs: 24 * HOUR, lastCheckIn: Date.now(), armed: false, triggeredAt: null, warned: 0, pin: null, duress: null, pinFails: 0, pinLock: 0, releases: [], ...(await kmm.elgSeal(userId, [])), log: await kmm.elgSeal(userId, []) };
}

// The history is encrypted too: it shows when an agent is awake.
async function note(c, kind) {
  const log = await kmm.elgOpen(c.log.cipher, c.log.kid);
  c.log = await kmm.elgSeal(c._id, [...log, { at: Date.now(), kind }].slice(-24));
}

/* ┌──────────────────────────────────────────────────────────────────────────┐
   │  EXTRA 14  ·  DURESS CHECK-IN                                            │
   │  Two PINs. Both give exactly the same answer on the screen. The second   │
   │  one also warns the handler quietly. REQUIREMENT 3: both are stored only │
   │  as salted hashes, and both are always checked, so timing is equal.      │
   └──────────────────────────────────────────────────────────────────────────┘ */
async function checkPin(user, c, pin) {
  if (!c.pin) return 'none';
  if (c.pinLock > Date.now()) throw fail(429, `Too many wrong PINs. Wait ${Math.ceil((c.pinLock - Date.now()) / 1000)} seconds.`);
  const text = String(pin ?? ''), real = verifyPassword(text, c.pin), duress = verifyPassword(text, c.duress);
  if (!real && !duress) {
    if (++c.pinFails >= 5) { c.pinFails = 0; c.pinLock = Date.now() + MIN; await raise('CHECK-IN LOCKED', 'Five wrong check-in PINs in a row.', { actor: user._id, forHandler: user.handlerId }); }
    await put(Contingency, c);
    throw fail(401, 'That PIN is not correct.');
  }
  c.pinFails = 0;
  if (duress) {
    const { codename, sector } = await kmm.rsaOpen(user.enc, user.rsaKid, ['codename', 'sector']);
    await raise('DURESS CHECK-IN', `${codename} used the duress PIN in sector ${sector}. The screen looks normal, but someone is forcing them. Their letters are locked until they check in with the real PIN.`, { severity: 'critical', actor: user._id, forHandler: user.handlerId });
  }
  return duress ? 'duress' : 'real';
}

/* ┌──────────────────────────────────────────────────────────────────────────┐
   │  EXTRA 14 (continued)  ·  THE DURESS PIN LOCKS THE LETTERS               │
   │  After a duress PIN nobody can open or change the letters, not even with │
   │  the real PIN, until a check-in with the REAL PIN. The screen never says │
   │  that they are locked for this reason. The letters are still released if │
   │  the timer runs out.                                                     │
   │  "hold" is a keyed tag, so a database thief cannot read the state.       │
   └──────────────────────────────────────────────────────────────────────────┘ */
const SEALED = 'The letters are sealed right now. They open after your next check-in.';
const isHeld = (c) => c.hold === laneTag(c._id, 'letters held');
const setHold = (c, held) => { c.hold = laneTag(c._id, held ? 'letters held' : 'letters free'); };
// Every way to open or change the letters goes through here.
async function mayTouch(user, c, pin) {
  const which = await checkPin(user, c, pin);
  if (which === 'duress') setHold(c, true);
  if (which !== 'none') await put(Contingency, c);
  if (isHeld(c)) throw fail(423, SEALED);
}
async function namedLetters(user, c) {
  const who = people(), letters = await kmm.elgOpen(c.cipher, c.kid);
  for (const l of letters) l.name = (await who(l.to === 'handler' ? user.handlerId : l.to))?.codename;
  return letters;
}
export async function openLetters(user, pin) {
  const c = await get(Contingency, user._id);
  await mayTouch(user, c, pin);
  return { letters: await namedLetters(user, c) };
}

export async function read(user) {
  const c = await get(Contingency, user._id), all = await namedLetters(user, c);
  // With a PIN, the screen gets only the NUMBER of letters: no title, no name, no
  // text. This answer is the same whether the letters are locked or not.
  return { ...shape(c), hasPin: !!c.pin, count: all.length, letters: c.pin ? [] : all, log: await kmm.elgOpen(c.log.cipher, c.log.kid) };
}

export async function save(user, input, trace) {
  const c = await get(Contingency, user._id), armed = !!input.armed;
  if (!GRACE[+input.intervalMs]) throw fail(400, 'Choose one of the listed intervals.');
  if (armed && !user.handlerId) throw fail(400, 'Handlers have no handler above them, so this switch cannot be armed.');
  // Someone who takes over an open screen must not be able to change anything.
  await mayTouch(user, c, input.pin);
  // No letters in the request means: keep the letters that are stored.
  const letters = Array.isArray(input.letters) ? [] : await kmm.elgOpen(c.cipher, c.kid);
  for (const l of (Array.isArray(input.letters) ? input.letters : []).slice(0, 4)) {
    const to = l.to === 'handler' ? 'handler' : String(l.to ?? ''), title = String(l.title ?? '').trim().slice(0, 120), body = String(l.body ?? '').trim().slice(0, 4000);
    if (!title && !body) continue;
    if (to !== 'handler') { const u = await get(User, to); if (u?.status !== 'active' || to === user._id) throw fail(400, 'Choose who should receive each letter.'); }
    if (armed && !body) throw fail(400, 'Write every letter before you arm the switch.');
    letters.push({ to, title: title || 'If I go dark', body });
  }
  if (armed && !letters.length) throw fail(400, 'Write a letter before you arm the switch.');
  if (input.newPin || input.newDuress) {
    const a = String(input.newPin ?? ''), b = String(input.newDuress ?? '');
    if (!/^\d{4,8}$/.test(a) || !/^\d{4,8}$/.test(b) || a === b) throw fail(400, 'Choose two different PINs with 4 to 8 digits.');
    c.pin = hashPassword(a, trace); c.duress = hashPassword(b);
  }
  const was = c.armed;
  Object.assign(c, await kmm.elgSeal(user._id, letters, trace, 'sealed letters'), { intervalMs: +input.intervalMs, armed, lastCheckIn: Date.now(), triggeredAt: null, warned: 0, releases: [] });
  if (armed || was) await note(c, armed ? 'armed' : 'off');
  await put(Contingency, c, trace);
  await record(armed ? 'SWITCH ARMED' : 'SWITCH DISARMED', 'Dead-man switch settings were saved.', { actor: user._id });
}

export async function checkIn(user, pin, trace) {
  const c = await get(Contingency, user._id);
  const which = await checkPin(user, c, pin);
  if (which !== 'none') setHold(c, which === 'duress'); // the real PIN unlocks the letters again
  await note(c, { dark: 'missed', grace: 'late' }[stage(c)] ?? 'on time');
  Object.assign(c, { lastCheckIn: Date.now(), triggeredAt: null, warned: 0, releases: [] }); // unread letters are taken back
  await put(Contingency, c, trace);
  await record('CHECK-IN', 'Heartbeat received.', { actor: user._id });
}

// Called every few seconds by the sweeper.
export async function sweepSwitches() {
  for (const c of await list(Contingency, { armed: true, triggeredAt: null })) {
    if (c._tampered) continue;
    const now = stage(c);
    if (now === 'calm') continue;
    const user = await get(User, c._id).catch(() => null);
    if (!user?.handlerId || user.status !== 'active') continue;

    // WARNING STAGES: one email at 25% and one at 10% of the time left.
    const level = now === 'low' ? 1 : 2;
    if (now !== 'grace' && c.warned < level) {
      c.warned = level; await put(Contingency, c);
      const { email } = await kmm.rsaOpen(user.enc, user.rsaKid, ['email']);
      sendReminder(email, dueAt(c), level === 2).catch((e) => console.error('Reminder:', e.message)); // no waiting
    }
    if (Date.now() < dueAt(c) + GRACE[c.intervalMs]) continue;

    // DARK: every letter is encrypted again for its own reader.
    for (const letter of await kmm.elgOpen(c.cipher, c.kid)) {
      let to = letter.to === 'handler' ? user.handlerId : letter.to;
      const sealed = await kmm.elgSeal(to, letter).catch(() => { to = user.handlerId; return kmm.elgSeal(to, letter); }); // reader gone: the handler gets it
      c.releases.push({ id: randomHex(6), to, ...sealed });
    }
    c.triggeredAt = Date.now();
    await note(c, 'dark');
    await put(Contingency, c);
    const { codename } = await kmm.rsaOpen(user.enc, user.rsaKid, ['codename']);
    await raise('OPERATIVE WENT DARK', `${codename} missed the check-in. ${c.releases.length} sealed ${c.releases.length === 1 ? 'letter was' : 'letters were'} released.`, { severity: 'critical', actor: user._id, forHandler: user.handlerId });
  }
}

const openFor = async (c, userId) => Promise.all(c.releases.filter((r) => r.to === userId).map(async (r) => ({ id: r.id, ...(await kmm.elgOpen(r.cipher, r.kid)) })));

// Letters from people who went dark, addressed to this user.
export async function inbox(user) {
  const who = people(), out = [];
  for (const c of await list(Contingency, { triggeredAt: { $gt: 0 } })) if (!c._tampered) for (const l of await openFor(c, user._id)) out.push({ id: l.id, title: l.title, body: l.body, from: (await who(c._id))?.codename ?? 'Unknown', at: c.triggeredAt });
  return out;
}

/* EXTRA 15  ·  HEARTBEAT WALL: every operative of this handler, worst first */
export async function watch(handler) {
  const who = people(), out = [];
  for (const c of await list(Contingency)) {
    const p = await who(c._id);
    if (p?.handlerId !== handler._id || p.status !== 'active') continue;
    if (c._tampered) { out.push({ id: c._id, codename: p.codename, sector: p.sector, tampered: true }); continue; }
    out.push({ id: c._id, codename: p.codename, sector: p.sector, ...shape(c), letters: await openFor(c, handler._id) });
  }
  return out;
}

// The small summary every page needs: my own timer, and letters waiting for me.
export async function lifeline(user) {
  const c = await get(Contingency, user._id).catch(() => null);
  const dark = await list(Contingency, { triggeredAt: { $gt: 0 } });
  return { self: c?.armed ? { ...shape(c), hasPin: !!c.pin } : null, letters: dark.reduce((n, x) => n + (x._tampered ? 0 : x.releases.filter((r) => r.to === user._id).length), 0) };
}
