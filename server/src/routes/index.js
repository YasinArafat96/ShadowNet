// Every address of the API, and which permission each one needs.
import { Router } from 'express';
import { raise, readLedger, record } from '../audit.js';
import { config } from '../config.js';
import * as kmm from '../kmm.js';
import { fail, serial } from '../lock.js';
import { allow } from '../rbac.js';
import * as sessions from '../session.js';
import * as auth from '../services/auth.js';
import * as cons from '../services/console.js';
import * as contingency from '../services/contingency.js';
import { desk } from '../services/decoy.js';
import * as dispatch from '../services/dispatch.js';
import * as dossier from '../services/dossier.js';
import * as drops from '../services/drops.js';
import * as field from '../services/field.js';
import * as lab from '../services/lab.js';
import * as mission from '../services/mission.js';
import * as transport from '../services/transport.js';
import * as protocol from '../services/protocol.js';

const api = Router();
const read = (fn) => async (req, res) => res.json((await fn(req, res)) ?? { ok: true });
const write = (fn) => async (req, res) => res.json((await serial(() => fn(req, res))) ?? { ok: true });

// Slows down password guessing: LOGIN_LIMIT (40) sign-in requests per minute for one address.
const hits = new Map();
const limiter = (req, res, next) => {
  const now = Date.now(), recent = (hits.get(req.ip) ?? []).filter((t) => t > now - 60e3);
  recent.push(now); hits.set(req.ip, recent);
  if (recent.length > config.loginLimit) return res.status(429).json({ error: 'Too many attempts. Wait one minute.' });
  next();
};

/* ---- REQUIREMENT 1 + 4: registration, login, second factor ---------------- */
api.post('/auth/register', limiter, write(async (req) => { const id = await auth.register(req.body, req.trace); await cons.tellHandler(id); return { ok: true }; }));
api.post('/auth/login', limiter, write((req) => auth.login(req.body, req)));
api.post('/auth/2fa/begin', limiter, async (req, res) => {
  const { send, ...out } = await serial(() => auth.beginSecondFactor(req.body, req));
  if (send) Object.assign(out, await send());
  res.json(out);
});
api.post('/auth/2fa/verify', limiter, write((req, res) => auth.verifySecondFactor(req.body, req, res)));
// EXTRA 17: forgot password
api.post('/auth/reset/begin', limiter, write((req) => auth.beginReset(req.body, req)));
api.post('/auth/reset/finish', limiter, write((req) => auth.finishReset(req.body, req)));

/* ---- REQUIREMENT 12: from here on, every request needs a valid session ---- */
api.use(sessions.requireSession);

api.post('/auth/logout', write(async (req, res) => { await sessions.revoke(req.session); sessions.clearCookie(res); }));
api.get('/auth/me', read(async (req) => {
  if (req.decoy) return { desk: true };
  const { codename, username, sector } = await kmm.rsaOpen(req.user.enc, req.user.rsaKid, ['codename', 'username', 'sector']);
  return { id: req.user._id, role: req.user.role, codename, username, sector, hasHandler: !!req.user.handlerId, lab: config.lab };
}));

/* ---- FEATURE 2: a duress session reaches ONLY the decoy desk -------------- */
api.get('/desk', read((req) => { if (!req.decoy) throw fail(404, 'Not found'); return desk(); }));
api.use((req, res, next) => (req.decoy ? res.status(404).json({ error: 'Not found' }) : next()));

/* PANIC WIPE: cancels every session of this account on every device */
api.post('/auth/panic', write(async (req, res) => {
  const n = await sessions.revokeAll(req.user._id);
  sessions.clearCookie(res);
  await raise('PANIC WIPE', `An operative used Panic Wipe. ${n} session(s) cancelled.`, { actor: req.user._id, forHandler: req.user.handlerId });
}));

api.get('/ops', allow('ops.view'), read(async (req) => ({ ...(await cons.overview(req.user)), ...(await contingency.lifeline(req.user)), ...(await protocol.waiting(req.user)), ...(await drops.waiting(req.user)), ...(await field.job(req.user)) })));
api.get('/contacts', allow('dispatch.write'), read((req) => cons.contacts(req.user)));

/* ---- REQUIREMENT 6: posts ------------------------------------------------- */
api.get('/dispatches', allow('dispatch.read'), read((req) => dispatch.feed(req.user, req.trace)));
api.post('/dispatches', allow('dispatch.write'), write((req) => dispatch.create(req.user, req.body, req.trace)));
api.post('/dispatches/:id/open', allow('dispatch.read'), write((req) => dispatch.open(req.user, req.params.id, req.trace)));
api.post('/dispatches/:id/thread', allow('dispatch.read'), write((req) => dispatch.thread(req.user, req.params.id, req.trace)));
api.post('/dispatches/:id/burn-mine', allow('dispatch.read'), write((req) => dispatch.burnMine(req.user, req.params.id, req.trace)));
api.put('/dispatches/:id', allow('dispatch.write'), write((req) => dispatch.edit(req.user, req.params.id, req.body, req.trace)));
api.delete('/dispatches/:id', allow('dispatch.write'), write((req) => dispatch.destroy(req.user, req.params.id, req.trace)));

/* ---- REQUIREMENT 6: profile ----------------------------------------------- */
api.get('/dossier', allow('dossier.own'), read((req) => dossier.read(req.user)));
api.put('/dossier', allow('dossier.own'), write((req) => dossier.update(req.user, req.body, req.trace)));
api.put('/dossier/password', allow('dossier.own'), write((req) => auth.changePassword(req.user, req.body, req.trace)));

/* ---- REQUIREMENT 5: key management ---------------------------------------- */
api.get('/keys', allow('keys.own'), read((req) => kmm.directory(req.user._id)));
api.post('/keys/rotate', allow('keys.own'), async (req, res) => {
  const pairs = await kmm.makePairs(kmm.KINDS, req.trace); // slow part, done outside the lock
  const out = await serial(() => kmm.rotate(req.user._id, pairs, req.trace));
  await record('KEYS ROTATED', `Own keys rotated. ${out.records} records re-encrypted.`, { actor: req.user._id });
  res.json(out);
});
api.post('/keys/export', allow('keys.own'), read((req) => { auth.checkPassword(req.body.passphrase, 'Passphrase'); return kmm.exportBundle(req.user._id, req.body.passphrase, req.trace); }));

/* ---- FEATURE 6: dead-man's switch ----------------------------------------- */
api.get('/switch', allow('switch.own'), read((req) => contingency.read(req.user)));
api.put('/switch', allow('switch.own'), write((req) => contingency.save(req.user, req.body, req.trace)));
api.post('/switch/open', allow('switch.own'), write((req) => contingency.openLetters(req.user, req.body.pin)));
api.post('/switch/checkin', allow('switch.own'), write((req) => contingency.checkIn(req.user, req.body.pin, req.trace)));
api.get('/switch/inbox', allow('switch.own'), read((req) => contingency.inbox(req.user)));
api.get('/switch/watch', allow('switch.watch'), read((req) => contingency.watch(req.user)));

/* ---- EXTRA 1: split-key directives ---------------------------------------- */
api.get('/directives', allow('protocol.hold'), read((req) => protocol.mine(req.user)));
api.post('/directives', allow('protocol.request'), write((req) => protocol.create(req.user, req.body, req.trace)));
api.post('/directives/live', allow('protocol.hold'), read((req) => protocol.rollCall(req.user, req.body.holding)));
api.post('/directives/:id/refuse', allow('protocol.hold'), write((req) => protocol.refuse(req.user, req.params.id, req.body.reason, req.trace)));
api.post('/directives/:id/confirm', allow('protocol.hold'), write((req) => protocol.acknowledge(req.user, req.params.id, req.trace)));
api.post('/directives/:id/cancel', allow('protocol.hold'), write((req) => protocol.cancel(req.user, req.params.id, req.trace)));
api.post('/directives/:id/turn', allow('protocol.hold'), write((req) => protocol.turn(req.user, req.params.id, req.trace)));

/* ---- EXTRA 10: missions on the city maps ------------------------------------ */
api.get('/missions/:sector', allow('mission.read'), read((req) => mission.inCity(req.user, req.params.sector)));
api.post('/missions', allow('mission.manage'), write((req) => mission.plan(req.user, req.body, req.trace)));
api.post('/missions/:id/change', allow('mission.manage'), write((req) => mission.change(req.user, req.params.id, req.body, req.trace)));

/* ---- EXTRA 18 + 3: picture drops and signed pictures ------------------------ */
api.get('/drops', allow('drop.use'), read((req) => drops.mine(req.user)));
api.post('/drops', allow('drop.use'), write((req) => drops.leave(req.user, req.body, req.trace)));
api.post('/drops/sign', allow('drop.use'), read((req) => drops.sign(req.user, req.body, req.trace)));
api.post('/drops/verify', allow('drop.use'), read((req) => drops.verify(req.body, req.trace)));
api.post('/drops/:id/collect', allow('drop.use'), write((req) => drops.collect(req.user, req.params.id, req.trace)));
api.delete('/drops/:id', allow('drop.use'), write((req) => drops.wipe(req.user, req.params.id)));

/* ---- EXTRA 21: mission offers and field work --------------------------------- */
api.get('/field', allow('mission.do'), read((req) => field.desk(req.user, req.query?.round)));
api.post('/field', allow('mission.do'), write((req) => field.accept(req.user, req.body, req.trace)));
api.post('/field/:id/brief', allow('mission.do'), write((req) => field.brief(req.user, req.params.id, req.trace)));
api.post('/field/:id/step', allow('mission.do'), write((req) => field.step(req.user, req.params.id, req.body, req.trace)));
api.delete('/field/:id', allow('mission.do'), write((req) => field.giveBack(req.user, req.params.id)));

/* ---- EXTRA 23: God's eye. A browser key is not a secret, but only a signed-in
   agent gets it. In the Google console it is locked to this website. ----------- */
api.get('/eye', allow('eye.use'), read(() => ({ key: config.mapsKey })));

/* ---- EXTRA 20: transport ---------------------------------------------------- */
api.get('/transport', allow('travel'), read((req) => transport.desk(req.user)));
api.post('/transport', allow('travel'), write((req) => transport.order(req.user, req.body, req.trace)));
api.post('/transport/:id/board', allow('travel'), write((req) => transport.board(req.user, req.params.id, req.trace)));
api.post('/transport/:id/arrive', allow('travel'), write((req) => transport.arrive(req.user, req.params.id, req.trace)));
api.delete('/transport/:id', allow('travel'), write((req) => transport.cancel(req.user, req.params.id)));

/* ---- REQUIREMENT 11 + FEATURE 7: handlers only ----------------------------- */
api.get('/console/accounts', allow('account.manage'), read(() => cons.accounts()));
api.post('/console/accounts/:id/:action', allow('account.manage'), write((req) => cons.setStatus(req.user, req.params.id, req.params.action)));
api.post('/console/posture', allow('posture.set'), write((req) => cons.setPosture(req.user, req.body.posture)));
api.post('/console/rotate', allow('keys.rotateAll'), read((req) => cons.rotateEveryone(req.user)));
api.get('/console/rotate', allow('keys.rotateAll'), read(() => cons.jobState() ?? { done: true, total: 0 }));
api.post('/console/scan', allow('integrity.scan'), read((req) => cons.scan(req.user, req.trace)));
api.get('/console/alerts', allow('alerts.read'), read((req) => cons.alerts(req.user)));
api.post('/console/alerts/:id/ack', allow('alerts.read'), write((req) => cons.acknowledge(req.user, req.params.id)));
api.get('/console/ledger', allow('ledger.read'), read(() => readLedger()));

/* ---- FEATURE 8: tamper sandbox, only when LAB_MODE=true -------------------- */
const labOnly = (req, res, next) => (config.lab ? next() : res.status(404).json({ error: 'Lab mode is off.' }));
api.get('/lab/rows', labOnly, allow('lab.tamper'), read(() => lab.rows()));
api.post('/lab/attack', labOnly, allow('lab.tamper'), write((req) => lab.attack(req.body)));
api.post('/lab/restore', labOnly, allow('lab.tamper'), write(() => lab.restore()));
api.post('/lab/hijack', labOnly, allow('lab.tamper'), read((req) => lab.hijack(req.user)));

api.use((req, res) => res.status(404).json({ error: 'Not found' }));
export default api;
