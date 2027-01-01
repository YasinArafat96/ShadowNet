import express from 'express';
import { config } from './config.js';
import { ensureSystemKeys } from './kmm.js';
import { serial } from './lock.js';
import { Challenge, Session } from './models.js';
import api from './routes/index.js';
import { sweepSwitches } from './services/contingency.js';
import { sweepDirectives } from './services/protocol.js';
import { sweepFlights } from './services/transport.js';
import { sweepDrops } from './services/drops.js';
import { burnExpired } from './services/dispatch.js';

/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 4  ·  LIVE CRYPTOGRAPHIC INSPECTOR  ·  server half              ║
   ║  Crypto functions call req.trace(). The steps travel back with the       ║
   ║  answer in "_trace" and the drawer shows them. It is OFF when LAB_MODE   ║
   ║  is false, because a real system must never show private values.         ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
const show = (v) => { const s = typeof v === 'bigint' ? v.toString(16) : Array.isArray(v) ? v.join(' | ') : String(v); return s.length > 220 ? `${s.slice(0, 200)}… (${s.length} digits)` : s; };
function inspector(req, res, next) {
  if (config.lab) {
    const steps = [];
    req.trace = (alg, title, data = {}) => { if (steps.length < 60) steps.push({ alg, title, data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, show(v)])) }); };
    const json = res.json.bind(res);
    res.json = (body) => json(steps.length && body && !Array.isArray(body) ? { ...body, _trace: steps } : body);
  }
  next();
}

// Browsers never let another website add this header, so forged requests (CSRF) fail.
const csrf = (req, res, next) => (req.method === 'GET' || req.headers['x-shadownet'] === '1' ? next() : res.status(403).json({ error: 'Request blocked.' }));

export function createApp() {
  const app = express();
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use('/api', (req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); }, express.json({ limit: '600kb' }), csrf, inspector, api);
  app.use('/api', (err, req, res, next) => {
    const status = err.status ?? 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something failed on the server. Check the server window.' : err.message, tamper: err.tamper });
  });
  return app;
}

// Every 4 seconds: burn finished dispatches, check dead-man switches, tidy up.
export async function boot() {
  await ensureSystemKeys();
  setInterval(() => serial(async () => {
    await burnExpired();
    await sweepSwitches();
    await sweepDirectives();
    await sweepDrops();
    await sweepFlights();
    await Challenge.deleteMany({ expiresAt: { $lt: Date.now() } });
    await Session.deleteMany({ expiresAt: { $lt: Date.now() - 86400e3 } });
  }).catch((e) => console.error('Sweeper:', e.message)), 4000);
}
