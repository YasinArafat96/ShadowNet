/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 21  ·  MISSION OFFERS, BRIEFING AND FIELD WORK                    ║
   ║  An agent chooses ONE offer. The briefing is locked to a place: the      ║
   ║  server gives it only when the agent's own encrypted profile says that   ║
   ║  they are in that city (REQUIREMENT 11, "need to know, need to be        ║
   ║  there"). Progress is ElGamal ciphertext (REQUIREMENT 7). The final      ║
   ║  report goes to the handler as an encrypted, signed dispatch.            ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import * as C from '../../../shared/crypto/index.js';
import { CITIES } from '../../../shared/cities.js';
import { record } from '../audit.js';
import * as kmm from '../kmm.js';
import { fail } from '../lock.js';
import { Assignment, Mission } from '../models.js';
import { blindIndex, get, list, put } from '../vault.js';
import * as dispatch from './dispatch.js';
import { POOL } from './missionPool.js';

const RANKS = [[0, 'Recruit'], [300, 'Operative'], [800, 'Specialist'], [1500, 'Shadow'], [2500, 'Legend']], HOUR = 3600e3;
const num = (text, max) => parseInt(C.sha256Hex(text).slice(0, 8), 16) % max; // always the same for the same text
const where = async (user) => (await kmm.rsaOpen(user.enc, user.rsaKid, ['sector'])).sector;
const spot = (city, name) => { const p = CITIES[city].places.find((x) => x[0] === name); return { name, x: p[1], y: p[2] }; };
const nearest = (city, x, y) => [...CITIES[city].places].sort((a, b) => Math.hypot(a[1] - x, a[2] - y) - Math.hypot(b[1] - x, b[2] - y))[0][0];
const sealMission = async (row, m) => Object.assign(row, await kmm.elgSeal(kmm.SYSTEM, m), { updatedAt: Date.now() });
const save = async (row, info, trace) => { Object.assign(row, await kmm.elgSeal(row.userId, info, trace, 'mission progress')); await put(Assignment, row, trace); };

/* The safe: a tiny RSA lock. The contact tells the private key d. It is a puzzle
   that shows how RSA decryption works. It protects nothing real. */
function safe(id) {
  const P = [47, 53, 59, 61, 67, 71, 73, 79], p = P[num(id + 'p', 8)], q = [83, 89, 97, 101, 103, 107][num(id + 'q', 6)], phi = (p - 1) * (q - 1), n = p * q;
  let e = 17; while (C.gcd(BigInt(e), BigInt(phi)) !== 1n) e += 2;
  const code = 1000 + num(id + 'm', n - 1000), d = C.modInv(BigInt(e), BigInt(phi)), c = C.modPow(BigInt(code), BigInt(e), BigInt(n));
  return { n, d: Number(d), c: Number(c), code };
}
// What an agent has to do. Handler missions are shorter.
function stepsOf(row, info, m) {
  const t = POOL.find((x) => x.id === info.pool);
  if (!t) return [{ kind: 'walk', to: { name: nearest(info.city, m.x, m.y), x: m.x, y: m.y }, title: 'Go to the marked place', text: 'Do what the briefing says.' }, { kind: 'report', title: 'Report to your handler' }];
  const s = safe(row._id), lines = [t.reply, ...t.wrong].sort((a, b) => num(row._id + a, 1e6) - num(row._id + b, 1e6));
  return [
    { kind: 'walk', to: spot(t.city, t.A), title: `Meet ${t.contact} in ${t.A}`, text: `Look for this person: ${t.look.toLowerCase()}.` },
    { kind: 'phrase', title: `Answer ${t.contact}`, contact: t.contact, look: t.look, ask: t.ask, lines, answer: t.reply },
    { kind: 'walk', to: spot(t.city, t.B), title: `Go to ${t.B}`, text: `Find ${t.target}.` },
    { kind: 'safe', title: `Open ${t.target}`, contact: t.contact, n: s.n, d: s.d, c: s.c, answer: String(s.code) },
    { kind: 'report', title: 'Report to your handler', text: t.orders },
  ];
}
const strip = ({ answer, ...x }) => x; // the answers never leave the server

const activeRow = async (user) => (await list(Assignment, { userId: user._id, status: { $in: ['accepted', 'briefed'] } })).find((a) => !a._tampered) ?? null;
async function open(user, row) {
  const info = await kmm.elgOpen(row.cipher, row.kid), here = (await where(user)) === info.city, base = { id: row._id, status: row.status, here, city: info.city, name: info.name, risk: info.risk, tease: info.tease, missionId: row.missionId, createdAt: row.createdAt };
  if (row.status !== 'briefed') return base; // no briefing, no steps, not even a hint
  const m = await kmm.elgOpen(...(await get(Mission, row.missionId).then((x) => [x.cipher, x.kid]))), t = POOL.find((x) => x.id === info.pool), steps = stepsOf(row, info, m);
  const first = steps[0].to, start = [...CITIES[info.city].places].sort((a, b) => Math.hypot(b[1] - first.x, b[2] - first.y) - Math.hypot(a[1] - first.x, a[2] - first.y))[0];
  return { ...base, step: info.step, slips: info.slips, start: { name: start[0], x: start[1], y: start[2] }, briefing: t ? { situation: t.situation, contact: { name: t.contact, look: t.look, ask: t.ask, reply: t.reply }, meet: t.A, target: { place: t.B, what: t.target }, orders: t.orders } : { situation: m.brief, orders: `Go to ${nearest(info.city, m.x, m.y)} and report when it is done.` }, steps: steps.map((s, i) => (i <= info.step ? strip(s) : { kind: s.kind, title: s.title, to: s.to })) };
}
async function record_(user) {
  const done = []; for (const a of await list(Assignment, { userId: user._id, status: 'done' })) if (!a._tampered) { const i = await kmm.elgOpen(a.cipher, a.kid).catch(() => null); if (i) done.push({ id: a._id, name: i.name, city: i.city, points: i.points, at: a.doneAt }); }
  const points = done.reduce((n, d) => n + d.points, 0), at = RANKS.filter(([p]) => points >= p).length - 1;
  return { done, points, rank: RANKS[at][1], next: RANKS[at + 1] ? { name: RANKS[at + 1][1], at: RANKS[at + 1][0], from: RANKS[at][0] } : null };
}

export async function desk(user, round = 0) {
  const now = await activeRow(user), here = await where(user), out = { here, active: now && await open(user, now), offers: [], ...(await record_(user)) };
  if (now) return out;
  const used = new Set(); for (const a of await list(Assignment, { userId: user._id, status: 'done' })) if (!a._tampered) used.add((await kmm.elgOpen(a.cipher, a.kid).catch(() => ({}))).pool);
  const fresh = POOL.filter((t) => !used.has(t.id)), all = (fresh.length >= 5 ? fresh : POOL).sort((a, b) => num(user._id + a.id, 1e9) - num(user._id + b.id, 1e9)), from = ((Math.max(0, Math.floor(+round) || 0) * 5) % all.length);
  out.offers = [...all, ...all].slice(from, from + 5).map((t) => ({ pool: t.id, city: t.city, name: t.name, risk: t.risk, tease: t.tease, points: t.risk * 100 }));
  // Missions that a handler planned without a leader are offered to everybody.
  for (const row of (await list(Mission, { open: true })).slice(0, 4)) if (!row._tampered) { const m = await kmm.elgOpen(row.cipher, row.kid); if (!m.closedAt && !m.lead) out.offers.unshift({ mission: row._id, city: m.sector, name: m.name, risk: 3, tease: 'Planned by your handler. The details are told on site.', points: 200, handler: true }); }
  return out;
}

export async function accept(user, input, trace) {
  if (await activeRow(user)) throw fail(409, 'You already have a mission. Finish it or give it back first.');
  const t = POOL.find((x) => x.id === input.pool), now = Date.now(); let row, m, info;
  if (t) {
    const A = spot(t.city, t.A);
    m = { name: t.name, brief: `${t.situation} ${t.orders}`, sector: t.city, x: A.x, y: A.y, lead: user._id, startsAt: now, endsAt: now + 72 * HOUR, closedAt: null, outcome: null, sealed: true };
    row = { _id: C.randomHex(8), sectorIdx: blindIndex('sector', t.city), createdBy: kmm.SYSTEM, createdAt: now }; info = { pool: t.id, city: t.city, name: t.name, risk: t.risk, tease: t.tease };
  } else {
    row = await get(Mission, String(input.mission ?? '')); if (!row?.open) throw fail(409, 'This mission is not on offer any more.');
    m = await kmm.elgOpen(row.cipher, row.kid); if (m.lead || m.closedAt) throw fail(409, 'Another agent was faster.');
    Object.assign(m, { lead: user._id, sealed: true }); if (m.startsAt > now) { m.endsAt -= m.startsAt - now; m.startsAt = now; } row.open = false; info = { pool: null, city: m.sector, name: m.name, risk: 3, tease: 'Planned by your handler.' };
  }
  await sealMission(row, m); await put(Mission, row, trace);
  const a = { _id: C.randomHex(8), userId: user._id, status: 'accepted', missionId: row._id, createdAt: now, briefedAt: 0, doneAt: 0 };
  await save(a, { ...info, step: 0, slips: 0, points: 0 }, trace);
  await record('MISSION ACCEPTED', `Mission ${info.name} was accepted.`, { actor: user._id });
  return open(user, a);
}

async function mine(user, id, ...status) {
  const a = await get(Assignment, String(id)); if (!a || a.userId !== user._id) throw fail(404, 'There is no such mission.');
  if (!status.includes(a.status)) throw fail(409, 'This mission has already moved on.');
  return { a, info: await kmm.elgOpen(a.cipher, a.kid) };
}
const mustBeThere = async (user, city) => { if ((await where(user)) !== city) throw fail(403, `This is only told in ${city}. Travel there first.`); };

export async function brief(user, id, trace) {
  const { a, info } = await mine(user, id, 'accepted', 'briefed');
  // >>> the lock: the agent must really be in the city <<<
  await mustBeThere(user, info.city);
  if (a.status === 'accepted') {
    const row = await get(Mission, a.missionId), m = await kmm.elgOpen(row.cipher, row.kid); m.sealed = false; await sealMission(row, m); await put(Mission, row);
    Object.assign(a, { status: 'briefed', briefedAt: Date.now() }); await put(Assignment, a, trace);
    await record('MISSION BRIEFED', `Briefing for ${info.name} was given in ${info.city}.`, { actor: user._id });
  }
  return open(user, a);
}

export async function step(user, id, input, trace) {
  const { a, info } = await mine(user, id, 'briefed'); await mustBeThere(user, info.city);
  const row = await get(Mission, a.missionId), m = await kmm.elgOpen(row.cipher, row.kid), s = stepsOf(a, info, m)[info.step], said = String(input.answer ?? '').trim();
  if (s.kind !== input.kind) throw fail(409, 'Do the current step first.');
  if (s.answer && said !== s.answer) { info.slips++; await save(a, info); return { ok: false, slips: info.slips, active: await open(user, a) }; }
  if (s.kind === 'report') {
    if (said.length < 5) throw fail(400, 'Write a short report first.');
    await dispatch.create(user, { title: `Report: ${info.name}`, body: said, audience: user.handlerId ? 'handler' : 'self', theme: 'itinerary', missionId: a.missionId, essential: true }, trace);
    if (!m.closedAt) { Object.assign(m, { closedAt: Date.now(), outcome: 'success' }); await sealMission(row, m); await put(Mission, row); }
    info.points = info.pool ? Math.max(50, info.risk * 100 - info.slips * 25) : 200; Object.assign(a, { status: 'done', doneAt: Date.now() }); await save(a, info, trace);
    await record('MISSION COMPLETED', `Mission ${info.name} was completed.`, { actor: user._id });
    return { ok: true, finished: { name: info.name, city: info.city, points: info.points, slips: info.slips }, ...(await record_(user)) };
  }
  info.step++; await save(a, info, trace);
  return { ok: true, active: await open(user, a) };
}

export async function giveBack(user, id) {
  const { a, info } = await mine(user, id, 'accepted', 'briefed'), row = await get(Mission, a.missionId), m = await kmm.elgOpen(row.cipher, row.kid);
  if (info.pool) Object.assign(m, { closedAt: Date.now(), outcome: 'failed' }); else { Object.assign(m, { lead: null, sealed: false }); row.open = true; }
  await sealMission(row, m); await put(Mission, row); a.status = 'left'; await put(Assignment, a);
  await record('MISSION GIVEN BACK', `Mission ${info.name} was given back.`, { actor: user._id });
}
// The small line that the other pages show.
export async function job(user) { const a = await activeRow(user); if (!a) return { job: null }; const i = await kmm.elgOpen(a.cipher, a.kid); return { job: { id: a._id, name: i.name, city: i.city, status: a.status, here: (await where(user)) === i.city } }; }
