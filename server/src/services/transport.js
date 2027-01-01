/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 20  ·  TRANSPORT                                                  ║
   ║  Order a ticket, board, land. The agent's location changes ONLY after    ║
   ║  the landing, and it is stored encrypted (REQUIREMENT 2 and 6, RSA).     ║
   ║  A ticket shows where an agent goes and under which name, so it is       ║
   ║  encrypted with ElGamal (REQUIREMENT 7) and signed with ECDSA. The gate  ║
   ║  checks the signature before boarding.                                   ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import * as C from '../../../shared/crypto/index.js';
import { SECTORS } from '../../../shared/sectors.js';
import { AIRPORT, MEALS, WAYS, cabin, distance, fare, flightMs, minutes } from '../../../shared/travel.js';
import { record } from '../audit.js';
import * as kmm from '../kmm.js';
import { fail } from '../lock.js';
import { Ticket, User } from '../models.js';
import { get, list, put } from '../vault.js';
import * as dossier from './dossier.js';

const need = (ok, message) => { if (!ok) throw fail(400, message); };
const sealText = (t, info) => C.canonical({ use: 'ticket', id: t._id, user: t.userId, info });
const where = async (user) => (await kmm.rsaOpen(user.enc, user.rsaKid, ['sector'])).sector;
const pick = (letters, n) => Array.from(C.randomBytes(n), (b) => letters[b % letters.length]).join('');
const show = async (t) => ({ id: t._id, status: t.status, createdAt: t.createdAt, boardedAt: t.boardedAt, arrivedAt: t.arrivedAt, ms: t.ms, elapsed: t.boardedAt ? Date.now() - t.boardedAt : 0, ...(await kmm.elgOpen(t.cipher, t.kid)) });
const open = async (user) => (await list(Ticket, { userId: user._id, status: { $in: ['issued', 'flying'] } })).find((t) => !t._tampered) ?? null;

export async function desk(user) {
  const now = await open(user), past = [];
  for (const t of await list(Ticket, { userId: user._id, status: 'used' }, { sort: { arrivedAt: -1 }, limit: 24 })) if (!t._tampered) past.push(await show(t).catch(() => null));
  return { here: await where(user), ticket: now && await show(now), past: past.filter(Boolean) };
}

export async function order(user, input, trace) {
  const from = await where(user), to = String(input.to ?? ''), way = WAYS[input.way] && input.way;
  if (await open(user)) throw fail(409, 'You already have a ticket. Use it or cancel it first.');
  need(SECTORS[to] && AIRPORT[to], 'Choose a destination from the board.'); need(to !== from, `You are already in ${from}.`); need(way, 'Choose how you want to travel.');
  const seat = WAYS[way].rows ? cabin(from, to, way).flat().find((s) => s && s.id === input.seat && !s.sold)?.id : 'Crate'; need(seat, 'Choose a free seat.');
  const cover = String(input.cover ?? '').trim().slice(0, 40); need(cover, 'Enter the name for the passport.');
  const km = distance(from, to), _id = C.randomHex(8), info = { from, to, way, seat, cover, meal: MEALS.includes(input.meal) ? input.meal : MEALS[0], km, minutes: minutes(km, way), fare: fare(km, way), code: pick('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6), flight: `${WAYS[way].line} ${100 + (C.randomBytes(2)[0] * 3 + C.randomBytes(1)[0]) % 900}`, gate: `${pick('ABCDEF', 1)}${1 + (C.randomBytes(1)[0] % 38)}` };
  const t = { _id, userId: user._id, status: 'issued', createdAt: Date.now(), boardedAt: 0, arrivedAt: 0, ms: flightMs(km), ...(await kmm.elgSeal(user._id, info, trace, 'ticket')) };
  const { kid } = await kmm.active(user._id, 'ECC');
  t.sig = { kid, ...C.ecdsaSign(sealText(t, info), await kmm.privateById(kid), trace) };
  await put(Ticket, t, trace);
  await record('TICKET ORDERED', `Ticket ${info.code}: ${from} to ${to}.`, { actor: user._id });
  return show(t);
}

async function mine(user, id, status) {
  const t = await get(Ticket, String(id));
  if (!t || t.userId !== user._id) throw fail(404, 'There is no such ticket.');
  if (t.status !== status) throw fail(409, 'This ticket cannot be used now.');
  return t;
}
export async function cancel(user, id) {
  const t = await mine(user, id, 'issued'); t.status = 'cancelled';
  await put(Ticket, t); await record('TICKET CANCELLED', `Ticket ${t._id.slice(0, 8)} was cancelled.`, { actor: user._id });
}
export async function board(user, id, trace) {
  const t = await mine(user, id, 'issued'), info = await kmm.elgOpen(t.cipher, t.kid);
  // >>> the gate checks the ECDSA signature of the ticket <<<
  const ok = C.ecdsaVerify(sealText(t, info), t.sig, await kmm.publicById(t.sig.kid));
  trace?.('ECC', 'Ticket signature checked at the gate', { r: t.sig.r, s: t.sig.s, status: ok ? 'VERIFIED' : 'INVALID' });
  if (!ok) throw fail(409, 'The seal of this ticket is wrong. The gate stays closed.');
  if ((await where(user)) !== info.from) throw fail(409, `This ticket starts in ${info.from}, but you are not there any more. Cancel it and order a new one.`);
  Object.assign(t, { status: 'flying', boardedAt: Date.now() });
  await put(Ticket, t, trace); await record('BOARDED', `Ticket ${info.code}: departure from ${info.from}.`, { actor: user._id });
  return show(t);
}
async function land(t, trace) {
  const user = await get(User, t.userId), info = await kmm.elgOpen(t.cipher, t.kid);
  // >>> REQUIREMENT 6: the profile is updated, encrypted again with RSA <<<
  await dossier.update(user, { sector: info.to }, trace, { travelled: true });
  Object.assign(t, { status: 'used', arrivedAt: Date.now() });
  await put(Ticket, t, trace); await record('ARRIVED', `Ticket ${info.code}: arrival in ${info.to}.`, { actor: t.userId });
  return show(t);
}
export async function arrive(user, id, trace) {
  const t = await get(Ticket, String(id));
  if (t?.userId === user._id && t.status === 'used') return show(t); // the server landed the plane already
  return land(await mine(user, id, 'flying'), trace);
}
// The browser was closed during the flight: the plane lands anyway.
export async function sweepFlights() {
  for (const t of await list(Ticket, { status: 'flying' })) if (!t._tampered && Date.now() > t.boardedAt + t.ms + 8000) await land(t).catch((e) => console.error('Landing:', e.message));
}
// Only for the demo data: an old trip for the passport.
export async function oldTrip(user, from, to, days) {
  const km = distance(from, to), at = Date.now() - days * 86400e3, info = { from, to, way: 'economy', seat: '23A', cover: 'Elena Marsh', meal: MEALS[0], km, minutes: minutes(km, 'economy'), fare: fare(km, 'economy'), code: pick('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6), flight: 'SN 214', gate: 'B12' };
  await put(Ticket, { _id: C.randomHex(8), userId: user._id, status: 'used', createdAt: at, boardedAt: at, arrivedAt: at, ms: 0, sig: null, ...(await kmm.elgSeal(user._id, info)) });
}
