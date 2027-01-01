/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 8  ·  MAC INTEGRITY VERIFICATION  ·  part 2 of 2            ║
   ║  Every database read and write goes through this file.                   ║
   ║    put()  -> calculates HMAC-SHA256 over the whole row, then saves       ║
   ║    get()  -> recalculates the tag. If it differs, the row is locked      ║
   ║              and a TAMPER ALERT is raised.                               ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { canonical, hmac, hmacHex, safeEqual } from '../../shared/crypto/index.js';
import { config } from './config.js';

// One master secret gives several independent keys, one for each job.
const subKey = (purpose) => hmac(config.masterSecret, 'shadownet/' + purpose);
const MAC_KEY = subKey('row-mac');
const INDEX_KEY = subKey('blind-index');
const TOKEN_KEY = subKey('session-token');
const LANE_KEY = subKey('lane');

export const blindIndex = (kind, value) => hmacHex(INDEX_KEY, `${kind}|${value.trim().toLowerCase()}`);
export const tokenMac = (s) => hmacHex(TOKEN_KEY, s);
export const laneTag = (id, lane) => hmacHex(LANE_KEY, `${id}|${lane}`);

// The collection name and the _id are inside the MAC. This stops an attacker
// from copying a valid row (tag included) over a different row.
export const rowMac = (Model, { mac, ...row }) => hmacHex(MAC_KEY, Model.modelName + '|' + canonical(row));
export const intact = (Model, row) => safeEqual(rowMac(Model, row), row.mac);

export class TamperError extends Error {
  constructor() { super('Integrity check failed. This record was changed outside ShadowNet and is locked.'); this.status = 409; this.tamper = true; }
}

const seen = new Set();
let onTamper = async () => {};
export const setTamperHandler = (fn) => { onTamper = fn; };
export const forgetTamper = (id) => { for (const k of seen) if (k.includes('|' + id + '|')) seen.delete(k); };

async function check(Model, row, trace) {
  const ok = intact(Model, row);
  trace?.('HMAC', `${Model.modelName} row ${row._id.slice(0, 8)} read`, { 'stored tag': row.mac, 'recomputed tag': rowMac(Model, row), status: ok ? 'VERIFIED' : 'TAMPERED' });
  if (!ok) {
    const id = `${Model.modelName}|${row._id}|${rowMac(Model, row)}`;
    if (!seen.has(id)) { seen.add(id); await onTamper(Model.modelName, row); }
  }
  return ok;
}

export async function put(Model, row, trace) {
  // A damaged row must never get a fresh valid tag, or we would "launder" the attack.
  if (row._tampered) throw new TamperError();
  const clean = JSON.parse(JSON.stringify(row));
  delete clean._tampered;
  clean.mac = rowMac(Model, clean);
  await Model.replaceOne({ _id: clean._id }, clean, { upsert: true });
  trace?.('HMAC', `${Model.modelName} row ${clean._id.slice(0, 8)} sealed and stored`, { tag: clean.mac });
  row.mac = clean.mac;
  return row;
}

// Returns the row, or null. Throws TamperError if the tag is wrong.
export async function get(Model, query, trace) {
  const row = await Model.findOne(typeof query === 'string' ? { _id: query } : query).lean();
  if (row && !(await check(Model, row, trace))) throw new TamperError();
  return row;
}

// Returns many rows. Damaged rows stay in the list with _tampered = true.
export async function list(Model, query = {}, { sort = { createdAt: -1 }, limit = 500 } = {}) {
  const rows = await Model.find(query).sort(sort).limit(limit).lean();
  for (const row of rows) if (!(await check(Model, row))) row._tampered = true;
  return rows;
}
