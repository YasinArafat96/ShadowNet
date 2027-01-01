/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 5  ·  ENCRYPTED FIELD DOSSIER AND DYNAMIC THREAT POSTURE        ║
   ║  REQUIREMENT 6  ·  VIEW AND UPDATE PROFILES (encrypted with RSA)         ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { SECTORS } from '../../../shared/sectors.js';
import { raise, record } from '../audit.js';
import * as kmm from '../kmm.js';
import { fail } from '../lock.js';
import { Setting, User } from '../models.js';
import { blindIndex, get, put } from '../vault.js';

export const LEVELS = ['green', 'amber', 'crimson'];
export const readThreat = async (user) => (await kmm.rsaOpen(user.dossier, user.rsaKid, ['threat'])).threat;
export const globalPosture = async () => (await get(Setting, 'global'))?.posture ?? 'green';
export const worst = (...levels) => LEVELS[Math.max(...levels.map((l) => LEVELS.indexOf(l)))];

// Decrypted on retrieval, for the owner only.
export async function read(user) {
  return { ...(await kmm.rsaOpen(user.enc, user.rsaKid)), ...(await kmm.rsaOpen(user.dossier, user.rsaKid)) };
}

const FIELDS = { contact: 120, codename: 30, agencyContact: 120, sector: 20 };
const DOSSIER = { safehouse: 200, extraction: 20, frequency: 60, threat: 10, notes: 2000 };

export async function update(user, input, trace, { travelled = false } = {}) {
  const before = await read(user);
  // EXTRA 20: a station changes only by landing there. Typing a city is not enough.
  if (typeof input.sector === 'string' && input.sector !== before.sector && !travelled) throw fail(403, `You are in ${before.sector}. Use Transport to move to another city.`);
  const { pub } = await kmm.active(user._id, 'RSA');
  const pick = (spec) => Object.fromEntries(Object.entries(spec).filter(([k]) => typeof input[k] === 'string').map(([k, max]) => [k, input[k].trim().slice(0, max)]));
  const enc = pick(FIELDS), dossier = pick(DOSSIER);
  if ('sector' in enc && !SECTORS[enc.sector]) throw fail(400, 'Choose a sector from the list.');
  if ('codename' in enc && !enc.codename) throw fail(400, 'Codename cannot be empty.');
  if ('threat' in dossier && !LEVELS.includes(dossier.threat)) throw fail(400, 'Unknown threat level.');
  if (typeof input.email === 'string' && input.email.trim().toLowerCase() !== before.email) {
    const email = input.email.trim().toLowerCase(), emailIdx = blindIndex('email', email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(400, 'Enter a valid email address.');
    if (await User.countDocuments({ emailIdx })) throw fail(409, 'That email is already registered.');
    enc.email = email; user.emailIdx = emailIdx;
  }
  // Only the changed groups are encrypted again. The plaintext is never saved.
  Object.assign(user.enc, kmm.rsaSeal(enc, pub, trace));
  Object.assign(user.dossier, kmm.rsaSeal(dossier, pub, trace));
  user.updatedAt = Date.now();
  await put(User, user, trace);
  await record('DOSSIER UPDATED', 'Dossier fields were encrypted again and saved.', { actor: user._id });

  // CRIMSON RULE: tell the assigned handler as soon as the level goes up.
  if (dossier.threat === 'crimson' && before.threat !== 'crimson') {
    await raise('THREAT LEVEL CRIMSON', `${enc.codename ?? before.codename} raised their threat level to Crimson in sector ${enc.sector ?? before.sector}. Their non-essential dispatches are now hidden.`, { severity: 'critical', actor: user._id, forHandler: user.handlerId });
  }
}
