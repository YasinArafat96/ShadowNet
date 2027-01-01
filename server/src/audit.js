/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 5  ·  HASH-CHAINED BLACK BOX LEDGER                               ║
   ║  Every security event stores the hash of the event before it. Deleting   ║
   ║  or editing one entry breaks every link after it, like a blockchain.     ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { canonical, randomHex, sha256Hex } from '../../shared/crypto/index.js';
import { Alert, Ledger } from './models.js';
import { SYSTEM, elgOpen, elgSeal } from './kmm.js';
import { list, put, setTamperHandler } from './vault.js';

const GENESIS = '0'.repeat(64);
const linkHash = ({ seq, at, type, severity, actor, cipher, prev }) => sha256Hex(canonical({ seq, at, type, severity, actor, cipher, prev }));

let queue = Promise.resolve();
export function record(type, detail, { severity = 'info', actor = null } = {}) {
  const job = queue.then(async () => {
    const [last] = await Ledger.find({}).sort({ seq: -1 }).limit(1).lean();
    const { kid, cipher } = await elgSeal(SYSTEM, detail);
    const e = { _id: randomHex(8), seq: (last?.seq ?? 0) + 1, at: Date.now(), type, severity, actor, cipher, kid, prev: last?.hash ?? GENESIS };
    e.hash = linkHash(e);
    await put(Ledger, e);
  });
  queue = job.catch(() => {});
  return job;
}

// An alert shows on the Handler Command Console and is also written in the ledger.
export async function raise(type, detail, { severity = 'high', actor = null, forHandler = null } = {}) {
  await record(type, detail, { severity, actor });
  const { kid, cipher } = await elgSeal(SYSTEM, detail);
  await put(Alert, { _id: randomHex(8), at: Date.now(), type, severity, forHandler, cipher, kid, ack: false });
}
setTamperHandler((model, row) => raise('TAMPER ALERT', `A ${model} record (${row._id.slice(0, 8)}) failed HMAC verification. Its data was changed outside ShadowNet.`, { severity: 'critical' }));

export async function readLedger(limit = 60) {
  const rows = await list(Ledger, {}, { sort: { seq: -1 }, limit });
  return Promise.all(rows.map(async (e) => ({ seq: e.seq, at: e.at, type: e.type, severity: e.severity, hash: e.hash, prev: e.prev, tampered: !!e._tampered, detail: e._tampered ? 'Entry failed its integrity check' : await elgOpen(e.cipher, e.kid) })));
}
export async function verifyChain() {
  const rows = await Ledger.find({}).sort({ seq: 1 }).lean();
  let prev = GENESIS, seq = 1;
  for (const e of rows) { if (e.seq !== seq || e.prev !== prev || linkHash(e) !== e.hash) return { ok: false, length: rows.length, brokenAt: seq }; prev = e.hash; seq++; }
  return { ok: true, length: rows.length };
}
