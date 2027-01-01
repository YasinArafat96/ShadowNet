/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 7  ·  ALL CRITICAL DATA IS STORED ENCRYPTED                 ║
   ║  Look at any collection in MongoDB Compass: names, emails, posts and     ║
   ║  private keys are only ciphertext. Every row also has a "mac" field.     ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import mongoose from 'mongoose';

const any = mongoose.Schema.Types.Mixed;
function collection(name, fields, indexes = []) {
  const shape = { _id: String, mac: String };
  for (const f of fields.split(' ')) shape[f] = { type: any };
  const schema = new mongoose.Schema(shape, { versionKey: false, minimize: false });
  for (const [keys, opts] of indexes) schema.index(keys, opts);
  return mongoose.model(name, schema);
}

// enc + dossier = RSA ciphertext. usernameIdx / emailIdx = keyed HMAC, so we can
// find a user by name without storing the name.
export const User = collection('User', 'role status usernameIdx emailIdx enc dossier rsaKid pw duress handlerId cardPub failed lockUntil createdAt updatedAt', [[{ usernameIdx: 1 }, { unique: true }], [{ emailIdx: 1 }, { unique: true }]]);
export const KeyPair = collection('KeyPair', 'userId kind version status pub wrapped createdAt retiredAt', [[{ userId: 1, kind: 1 }]]);
export const Dispatch = collection('Dispatch', 'authorId kid cipher sig audience recipientId essential theme maxReads reads readers expiresAt status receipt createdAt updatedAt edits threadId prio photo voice goneFor', [[{ createdAt: -1 }], [{ threadId: 1 }]]);
// Photos are kept apart so that the message list stays fast. Same _id as the dispatch.
export const Attachment = collection('Attachment', 'authorId kid cipher size createdAt');
export const Contingency = collection('Contingency', 'intervalMs lastCheckIn armed triggeredAt warned kid cipher log pin duress pinFails pinLock hold releases');
export const Session = collection('Session', 'userId lane fp createdAt expiresAt revoked device');
export const Challenge = collection('Challenge', 'userId lane fp otp nonce attempts expiresAt');
export const Ledger = collection('Ledger', 'seq at type severity actor cipher kid prev hash', [[{ seq: 1 }, { unique: true }]]);
export const Alert = collection('Alert', 'at type severity forHandler cipher kid ack');
export const Protocol = collection('Protocol', 'type request createdBy handlerId createdAt closedAt deadline windowMs startedAt slips k n kid cipher shares status y orderHash');
export const Mission = collection('Mission', 'sectorIdx kid cipher open createdBy createdAt updatedAt', [[{ sectorIdx: 1 }]]);
// EXTRA 18: the big part (cover and hidden bits) is kept apart, so that lists stay fast.
export const Drop = collection('Drop', 'authorId recipientId kid cipher sig hashes once status createdAt expiresAt collectedAt closedAt receipt', [[{ recipientId: 1, status: 1 }], [{ authorId: 1 }]]);
export const DropFilm = collection('DropFilm', 'authorId kid cipher film createdAt');
// EXTRA 20: tickets. The route, seat and cover name are inside the ciphertext.
export const Ticket = collection('Ticket', 'userId status kid cipher sig createdAt boardedAt arrivedAt ms', [[{ userId: 1, status: 1 }]]);
// EXTRA 21: which mission an agent chose, and how far they are.
export const Assignment = collection('Assignment', 'userId status missionId kid cipher createdAt briefedAt doneAt', [[{ userId: 1, status: 1 }]]);
export const Setting = collection('Setting', 'posture at by');

export const ALL = { User, KeyPair, Dispatch, Attachment, Contingency, Session, Challenge, Ledger, Alert, Protocol, Mission, Drop, DropFilm, Ticket, Assignment, Setting };
