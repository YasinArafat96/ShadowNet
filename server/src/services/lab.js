/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 8  ·  TAMPER-SIMULATION SANDBOX (for the live demo)             ║
   ║  Plays the attacker who has full access to MongoDB. These functions      ║
   ║  write to the database DIRECTLY and skip vault.js on purpose, exactly    ║
   ║  like someone editing a row in MongoDB Compass.                          ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { randomHex } from '../../../shared/crypto/index.js';
import { fail } from '../lock.js';
import { Dispatch, User } from '../models.js';
import * as sessions from '../session.js';
import { forgetTamper, intact, rowMac } from '../vault.js';

const backups = new Map(); // originals, so the demo can be repeated
const MODELS = { User, Dispatch };
const sample = (model, r) => (model === 'User' ? r.enc.codename[0] : r.cipher[0].b);

export async function rows() {
  const out = [];
  for (const [model, Model] of Object.entries(MODELS)) {
    for (const r of await Model.find(model === 'User' ? { role: 'operative', status: 'active' } : { status: 'live' }).sort({ createdAt: -1 }).limit(12).lean()) out.push({ model, id: r._id, hex: sample(model, r).slice(0, 64), tag: r.mac, ok: intact(Model, r), changed: backups.has(r._id) });
  }
  // A demoted attack can hide a row from the filter above, so changed rows are always listed.
  for (const [id, b] of backups) if (!out.some((r) => r.id === id)) { const r = await MODELS[b.model].findOne({ _id: id }).lean(); if (r) out.push({ model: b.model, id, hex: b.row && sample(b.model, r)?.slice(0, 64), tag: r.mac, ok: intact(MODELS[b.model], r), changed: true }); }
  return out;
}

export async function attack({ model, id, kind }) {
  const Model = MODELS[model];
  const r = Model && await Model.findOne({ _id: String(id) }).lean();
  if (!r || (model === 'User' && r.role === 'handler' && !backups.has(r._id))) throw fail(404, 'Choose a record from the list.');
  if (!backups.has(r._id)) backups.set(r._id, { model, row: structuredClone(r) });
  let before, after;
  if (kind === 'role') { // attack 2: make myself an administrator
    if (model !== 'User') throw fail(400, 'Only an account has a role.');
    before = r.role; r.role = after = 'handler';
  } else if (kind === 'swap') { // attack 3: replay a different row's data here
    const other = (await Model.find(model === 'User' ? { role: 'operative' } : { status: 'live' }).lean()).find((x) => x._id !== r._id);
    if (!other) throw fail(400, 'Two records are needed for this attack.');
    before = sample(model, r).slice(0, 64);
    // even the valid MAC is copied along with the data
    if (model === 'User') Object.assign(r, { enc: other.enc, dossier: other.dossier, rsaKid: other.rsaKid, mac: other.mac });
    else { const { _id, ...rest } = other; Object.assign(r, rest); }
    after = sample(model, r).slice(0, 64);
  } else { // attack 1: flip ONE bit of the ciphertext
    const hex = sample(model, r), at = 9;
    const flipped = hex.slice(0, at) + (parseInt(hex[at], 16) ^ 1).toString(16) + hex.slice(at + 1);
    if (model === 'User') r.enc.codename[0] = flipped; else r.cipher[0].b = flipped;
    before = hex.slice(0, 64); after = flipped.slice(0, 64);
  }
  await Model.replaceOne({ _id: r._id }, r); // direct write, no new MAC
  return { before, after, storedTag: r.mac, newTag: rowMac(Model, r) };
}
export async function restore() {
  for (const [id, { model, row }] of backups) { await MODELS[model].replaceOne({ _id: id }, row); forgetTamper(id); }
  const n = backups.size;
  backups.clear();
  return { restored: n };
}
export const isChanged = () => backups.size > 0;

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 7  ·  SESSION HIJACK SIMULATOR                                    ║
   ║  Tries four real attacks on a real token, through the same validate()    ║
   ║  function that protects every request (Requirement 12).                  ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
export async function hijack(user) {
  const fp = 'victim-device-' + randomHex(8), out = [];
  const make = async () => (await sessions.open(user._id, 'real', fp, 'Simulator')).token;
  const attempt = async (name, token, from) => { const r = await sessions.validate(token, from); out.push({ name, blocked: !!r.fail, result: r.fail ?? 'Access granted' }); };

  const token = await make();
  await attempt('Real owner, own device', token, fp);
  const [body, mac] = token.split('.');
  await attempt('Token payload edited to last longer', body.slice(0, -2) + (body.at(-2) === 'A' ? 'B' : 'A') + body.at(-1) + '.' + mac, fp);
  await attempt('Token stolen and used on another device', token, 'attacker-device');
  await attempt('Same stolen token tried again', token, fp);
  const second = await make();
  const { session } = await sessions.validate(second, fp);
  await sessions.revoke(session);
  await attempt('Token reused after sign-out', second, fp);
  return out;
}
