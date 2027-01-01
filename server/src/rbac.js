/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 11  ·  ROLE-BASED ACCESS CONTROL (RBAC)                     ║
   ║  Two roles. Each route asks for ONE permission by name. The role is      ║
   ║  covered by the row MAC, so editing "role" in MongoDB locks the account. ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
const OPERATIVE = ['dispatch.read', 'dispatch.write', 'dossier.own', 'keys.own', 'switch.own', 'protocol.hold', 'protocol.request', 'ops.view', 'mission.read', 'drop.use', 'travel', 'mission.do', 'eye.use'];
const HANDLER = [...OPERATIVE, 'account.manage', 'posture.set', 'keys.rotateAll', 'integrity.scan', 'alerts.read', 'ledger.read', 'switch.watch', 'dispatch.purge', 'mission.manage', 'lab.tamper'];

export const PERMISSIONS = { operative: new Set(OPERATIVE), handler: new Set(HANDLER) };
export const can = (user, permission) => !!PERMISSIONS[user.role]?.has(permission);

export const allow = (permission) => (req, res, next) => {
  if (can(req.user, permission)) return next();
  req.trace?.('RBAC', `Denied: ${permission}`, { role: req.user.role });
  res.status(403).json({ error: 'Your clearance does not cover this action.' });
};
