/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 8  ·  LIVE OPERATIONS GLOBE  (drawn from scratch on a canvas)     ║
   ║  Drag turns it freely in every direction, also over the poles. The       ║
   ║  direction is stored as a quaternion, so it can never get stuck.         ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { isStill } from './motion.js';
import { useEffect, useRef } from 'react';
import { LAND, vec } from './land.js';

const COLOR = { green: '#7fd6b4', amber: '#f4b63f', crimson: '#ff6257' };
const slerp = (a, b, t) => { // point on the arc between two cities, lifted off the ground
  const w = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) || 1e-6, p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w), up = 1 + 0.28 * Math.sin(Math.PI * t) * Math.min(1, w);
  return a.map((v, i) => (v * p + b[i] * q) * up);
};
// Quaternions: [w, x, y, z]
const qx = (a) => [Math.cos(a / 2), Math.sin(a / 2), 0, 0], qy = (a) => [Math.cos(a / 2), 0, Math.sin(a / 2), 0];
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const norm = (q) => { const l = Math.hypot(...q); return q.map((v) => v / l); };
const towards = (a, b, t) => { const s = a.reduce((n, v, i) => n + v * b[i], 0) < 0 ? -1 : 1; return norm(a.map((v, i) => v + (b[i] * s - v) * t)); };
const facing = ([lat, lon]) => mul(qx((lat * Math.PI) / 180), qy((-lon * Math.PI) / 180)); // north is up

/* EXTRA 20: where the plane is at this moment, and the drawing of the plane */
const smooth = (t) => t * t * (3 - 2 * t);
function plane(f, now) {
  const run = Math.max(0, Math.min(1, (performance.now() - f.from0) / f.ms)), t = Math.max(0, Math.min(1, run < 0.06 ? 0 : run > 0.95 ? 1 : smooth((run - 0.06) / 0.89))), a = vec(...f.from), b = vec(...f.to), wide = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))), lift = (v) => { const l = Math.hypot(...v), up = 1 + 0.07 * Math.sin(Math.PI * v.t) ** 0.7 * Math.min(1, wide * 2); return v.map((x) => (x / l) * up); }, on = (k) => { const v = slerp(a, b, k); v.t = k; return lift(v); }, pos = on(t), l = Math.hypot(...pos);
  return { t, run, wide, a, b, on, pos, place: [(Math.asin(pos[1] / l) * 180) / Math.PI, (Math.atan2(pos[0], pos[2]) * 180) / Math.PI] };
}
const SHAPE = { // seen from above, nose to the right
  economy: [[34, 0], [28, 4], [10, 4.6], [-6, 30], [-13, 30], [-5, 4.6], [-24, 4], [-31, 13], [-36, 13], [-32, 0]], jet: [[36, 0], [26, 3.2], [2, 3.6], [-14, 20], [-20, 20], [-13, 3.6], [-22, 5.5], [-28, 5.5], [-29, 12], [-34, 12], [-32, 0]], cargo: [[32, 0], [28, 6], [8, 7], [4, 34], [-6, 34], [-7, 7], [-24, 5], [-28, 15], [-36, 15], [-34, 0]],
};
function drawFlight(g, at, p, f, now, dpr, R) {
  const dots = 90; for (let i = 0; i <= dots; i++) { const k = i / dots, q = at(p.on(k)); if (q[2] < 0) continue; const done = k <= p.t; g.globalAlpha = done ? 0.35 + 0.65 * (k / Math.max(0.01, p.t)) : 0.4; g.fillStyle = done ? '#fff1cc' : '#f0b95b'; const s = (done ? 3 : 1.8) * dpr; g.fillRect(q[0] - s / 2, q[1] - s / 2, s, s); }
  const q = at(p.pos), e = 0.004, h = p.t < 0.996 ? [p.on(p.t), p.on(Math.min(1, p.t + e))] : [p.on(1 - e), p.on(1)], n1 = at(h[0]), n2 = at(h[1]), dir = Math.atan2(n2[1] - n1[1], n2[0] - n1[0]), l = Math.hypot(...p.pos), low = at(p.pos.map((x) => x / l)), high = Math.sin(Math.PI * p.t) ** 0.5, s = (0.75 + 0.75 * high) * dpr * Math.min(1.25, R / dpr / 420 + 0.35), shape = SHAPE[f.way] ?? SHAPE.economy;
  const body = (x, y, k) => { g.save(); g.translate(x, y); g.rotate(dir); g.scale(k, k); g.beginPath(); shape.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); [...shape].reverse().forEach(([a, b]) => g.lineTo(a, -b)); g.closePath(); };
  g.globalAlpha = 0.45; body(low[0] + (10 + 26 * high) * dpr, low[1] + (14 + 34 * high) * dpr, s * 0.8); g.fillStyle = '#000'; g.fill(); g.restore();
  g.globalAlpha = 1; const back = [-34, -22]; g.save(); g.translate(q[0], q[1]); g.rotate(dir); g.scale(s, s); if (p.t > 0 && p.t < 1) for (const y of [-11, 11]) { const tr = g.createLinearGradient(back[1], 0, -190, 0); tr.addColorStop(0, 'rgba(255,255,255,.75)'); tr.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = tr; g.lineWidth = 2.6; g.beginPath(); g.moveTo(back[1], y); g.lineTo(-190 * Math.min(1, p.t * 9), y); g.stroke(); } g.restore();
  body(q[0], q[1], s); const m = g.createLinearGradient(0, -30, 0, 30); m.addColorStop(0, '#ffffff'); m.addColorStop(0.5, '#e8f1f2'); m.addColorStop(1, '#8fa7ae'); g.fillStyle = m; g.shadowColor = '#000'; g.shadowBlur = 10 * dpr; g.fill(); g.shadowBlur = 0; g.lineWidth = 1; g.strokeStyle = '#0c1c21'; g.stroke(); g.fillStyle = f.way === 'cargo' ? '#5c6b4a' : f.way === 'jet' ? '#1b2529' : '#c9382b'; g.fillRect(-33, -1.6, 13, 3.2); g.fillStyle = '#16252b'; g.fillRect(25, -2.4, 3.4, 4.8);
  const tip = shape.reduce((x, y) => (y[1] > x[1] ? y : x)); if (now % 1100 < 130) { for (const [y, c] of [[-tip[1], '#ff3b30'], [tip[1], '#3bff7c']]) { g.fillStyle = c; g.beginPath(); g.arc(tip[0], y, 3.6, 0, 7); g.fill(); } } g.restore();
}

export default function Globe({ stations = [], routes = [], posture = 'green', center = [0.5, 0.5], scale = 0.44, start = 60, onPick, focus, look, flight }) {
  const ref = useRef(), live = useRef({});
  live.current = { stations, routes, posture, center, scale, onPick, focus, look, flight };
  const can = !!onPick;
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'), still = isStill(), stars = Array.from({ length: 260 }, () => [Math.random(), Math.random(), Math.random()]);
    let turn = facing([21.8, start]), zoom = 1, wish = 1, shift = 0, radius = 300, spots = [], hot = null, moved = 0, throwing = [0, 0], quiet = 0, raf, last = 0, stamp = 0, gap = 0, looked = null, until = 0;
    const touch = new Map();
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; };
    const watch = new ResizeObserver(size); watch.observe(cv); size();
    // The ground follows the finger exactly: distance / radius = angle.
    const roll = (dx, dy) => { turn = norm(mul(mul(qy(dx / radius), qx(dy / radius)), turn)); shift += dx * 0.00012; };
    const near = (e) => { if (!live.current.onPick) return null; const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return spots.map((s) => ({ ...s, d: Math.hypot(s.x - x, s.y - y) })).filter((s) => s.d < 24).sort((a, c) => a.d - c.d)[0]?.sector ?? null; };
    const spread = () => { const [a, b] = [...touch.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    const down = (e) => { if (e.button) return; touch.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); throwing = [0, 0]; if (touch.size === 1) moved = 0; else gap = spread(); cv.style.cursor = 'grabbing'; };
    const move = (e) => {
      const from = touch.get(e.pointerId); if (!from) { if (e.pointerType === 'mouse') { hot = near(e); cv.style.cursor = hot ? 'pointer' : ''; } return; }
      const dx = e.clientX - from[0], dy = e.clientY - from[1]; touch.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); quiet = performance.now();
      if (touch.size === 2) { const d = spread(); wish = Math.max(1, Math.min(2.6, (wish * d) / (gap || d))); gap = d; return; }
      if (moved < 6) return;
      hot = null; roll(dx, dy); const t = Math.max(1, e.timeStamp - stamp); stamp = e.timeStamp; throwing = [throwing[0] * 0.6 + (dx / t) * 0.4, throwing[1] * 0.6 + (dy / t) * 0.4];
    };
    const up = (e) => { if (!touch.delete(e.pointerId)) return; cv.style.cursor = ''; quiet = performance.now(); if (moved < 7 && e.type === 'pointerup' && !touch.size) { const s = near(e); if (s) live.current.onPick(s); } if (moved < 7 || e.timeStamp - stamp > 70 || still) throwing = [0, 0]; };
    const wheel = (e) => { e.preventDefault(); wish = Math.max(1, Math.min(2.6, wish * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0014)))); quiet = performance.now(); };
    // Keyboard: arrows turn the globe, Enter opens the city closest to the middle.
    const key = (e) => { const m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (m) { roll(...m); const { center: [a, b] } = live.current; quiet = performance.now(); requestAnimationFrame(() => { hot = [...spots].sort((p, q) => Math.hypot(p.x - cv.clientWidth * a, p.y - cv.clientHeight * b) - Math.hypot(q.x - cv.clientWidth * a, q.y - cv.clientHeight * b))[0]?.sector ?? null; }); } else if (e.key === 'Enter' && hot) live.current.onPick(hot); else return; e.preventDefault(); };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    if (can) { cv.addEventListener('wheel', wheel, { passive: false }); cv.addEventListener('keydown', key); }

    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      if (now - last < (touch.size ? 15 : 32)) return;
      const dt = Math.min(100, now - last); last = now;
      const { stations: st, routes: rt, posture: po, center: ce, scale: sc, focus: goal, look: lk, flight: fl } = live.current;
      // look: turn once to a point (the middle of a route), then the person is free again
      if (lk && lk !== looked) { looked = lk; until = now + 1500; wish = lk.zoom ?? 1; }
      const fp = fl && plane(fl, now);
      if (fp) { // EXTRA 20: the camera follows the plane, close at the start and at the end
        const k = still || !fl.seen ? 1 : 1 - Math.exp(-dt / 260); fl.seen = true; turn = towards(turn, facing(fp.place), k); const far = 1 + 1.5 * Math.min(1, fp.wide), z = 3.5 - (3.5 - 2.5 / far - 0.35) * Math.sin(Math.PI * fp.t) ** 0.6; zoom += (z - zoom) * k; wish = zoom;
      } else if (!goal && lk && now < until && !touch.size) { const k = still ? 1 : 1 - Math.exp(-dt / 260); turn = towards(turn, facing(lk.at), k); zoom += (wish - zoom) * k; quiet = now; }
      else if (goal) { const k = still ? 1 : 1 - Math.exp(-dt / 170); turn = towards(turn, facing(goal), k); zoom += (3.6 - zoom) * k * 0.7; wish = 1; }
      else {
        zoom += (wish - zoom) * Math.min(1, dt / 130);
        if (!touch.size && Math.hypot(...throwing) > 0.02) { roll(throwing[0] * dt, throwing[1] * dt); const k = Math.exp(-dt / 420); throwing = [throwing[0] * k, throwing[1] * k]; quiet = now; }
        // It turns by itself again only after a few quiet seconds.
        else if (!touch.size && !hot && !still && now - quiet > (quiet ? 5000 : 0)) { turn = mul(turn, qy(dt * 0.00006)); shift += dt * 0.0000012; }
      }
      const W = cv.width, H = cv.height, dpr = W / (cv.clientWidth || 1), R = Math.min(W, H) * sc * zoom, cx = W * ce[0], cy = H * ce[1], c = COLOR[po]; radius = R / dpr;
      const [w, x, y, z] = turn, m = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
      const at = (v) => [cx + (m[0] * v[0] + m[1] * v[1] + m[2] * v[2]) * R, cy - (m[3] * v[0] + m[4] * v[1] + m[5] * v[2]) * R, m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
      g.clearRect(0, 0, W, H);
      for (const [a, b, k] of stars) { g.globalAlpha = (0.2 + 0.7 * k) * (0.7 + 0.3 * Math.sin(now / 700 + k * 40)); g.fillStyle = '#fff'; const s = (0.6 + k * 1.5) * dpr; g.fillRect((((a + shift) % 1) + 1) % 1 * W, b * H, s, s); }
      g.globalAlpha = 1;
      const halo = g.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.45); halo.addColorStop(0, c + '66'); halo.addColorStop(0.25, c + '1f'); halo.addColorStop(1, c + '00'); g.fillStyle = halo; g.beginPath(); g.arc(cx, cy, R * 1.45, 0, 7); g.fill();
      const ball = g.createRadialGradient(cx - R * 0.42, cy - R * 0.46, 0, cx, cy, R * 1.05); ball.addColorStop(0, { green: '#1c6a6c', amber: '#6b4f17', crimson: '#7c1f22' }[po]); ball.addColorStop(0.55, { green: '#0b3440', amber: '#2f2209', crimson: '#380c10' }[po]); ball.addColorStop(1, '#020a0e'); g.fillStyle = ball; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
      const line = (f, n) => { g.beginPath(); let on = false; for (let i = 0; i <= n; i++) { const p = at(f(i)); if (p[2] < 0) { on = false; continue; } on ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); on = true; } g.stroke(); };
      g.strokeStyle = c + '2b'; g.lineWidth = dpr; for (let k = 0; k < 12; k++) line((i) => vec(i * 6 - 180, k * 15), 60); for (let k = 0; k < 5; k++) line((i) => vec(k * 30 - 60, i * 6), 60);
      g.save(); g.translate(cx, cy); g.rotate(now / 26000); g.strokeStyle = c; for (let i = 0; i < 120; i++) { const a = (i / 120) * 6.2832, l = i % 10 ? 0.018 : 0.045; g.globalAlpha = i % 10 ? 0.3 : 0.75; g.beginPath(); g.moveTo(Math.cos(a) * R * 1.13, Math.sin(a) * R * 1.13); g.lineTo(Math.cos(a) * R * (1.13 + l), Math.sin(a) * R * (1.13 + l)); g.stroke(); } g.restore(); g.globalAlpha = 1;
      g.strokeStyle = c + 'cc'; g.lineWidth = 1.5 * dpr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
      g.fillStyle = c;
      for (const v of LAND) { const p = at(v); if (p[2] < 0 || p[0] < -20 || p[0] > W + 20 || p[1] < -20 || p[1] > H + 20) continue; g.globalAlpha = Math.min(1, 0.22 + 0.5 * p[2] + (Math.max(0, cx - p[0] + cy - p[1]) / R) * 0.45); const s = (R * (0.0085 + 0.007 * p[2])) / Math.sqrt(zoom); g.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); }
      g.globalAlpha = 1;
      rt.forEach((r, n) => { const a = vec(...r.from), b = vec(...r.to), t0 = still ? 0.6 : (now / 3200 + n * 0.37) % 1.4; for (let i = 0; i < 46; i++) { const t = i / 45, p = at(slerp(a, b, t)); if (p[2] < -0.05) continue; const lit = Math.max(0, 1 - Math.abs(t0 - t) * 7); g.globalAlpha = 0.35 + 0.65 * lit; g.fillStyle = lit > 0.3 ? '#fff3d2' : c; const s = (1.6 + lit * 2.4) * dpr; g.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); } });
      for (const [k, tip, speed] of [[1.26, 0.5, 5200], [1.36, -0.7, 7900]]) for (let i = 0; i < 26; i++) { const a = (still ? 1 : now / speed) - i * 0.035, X = Math.cos(a), Z = Math.sin(a), px = cx + (X * Math.cos(tip) - Z * 0.28 * Math.sin(tip)) * R * k, py = cy + (X * Math.sin(tip) + Z * 0.28 * Math.cos(tip)) * R * k; if (Z < 0 && Math.hypot(px - cx, py - cy) < R) continue; g.globalAlpha = 1 - i / 26; g.fillStyle = i ? '#f0b95b' : '#fff'; const s = (i ? 2 : 6) * dpr; g.fillRect(px - s / 2, py - s / 2, s, s); }
      if (fp) drawFlight(g, at, fp, fl, now, dpr, R, cv);
      // Cities. Those with agents come first, so their names win when space is short.
      spots = []; const boxes = [], seen = st.map((s) => ({ s, p: at(vec(...s.at)) })).filter(({ p }) => p[2] > 0.05).sort((a, b) => (b.s.sector === hot) - (a.s.sector === hot) || !!b.s.agents - !!a.s.agents || b.p[2] - a.p[2]);
      for (const { s, p: [px, py, pz] } of seen) {
        spots.push({ sector: s.sector, x: px / dpr, y: py / dpr });
        const on = s.sector === hot, k = s.agents ? COLOR[s.threat ?? 'green'] : '#f0b95b', r = (s.agents ? 5 : 3.4) * dpr;
        if (s.agents && !still) { const pulse = (now / 1800 + (s.at[1] + 180) / 50) % 1; g.strokeStyle = k; g.globalAlpha = 1 - pulse; g.lineWidth = 1.5 * dpr; g.beginPath(); g.arc(px, py, (4 + pulse * 15) * dpr, 0, 7); g.stroke(); }
        g.globalAlpha = Math.min(1, 0.35 + pz); g.fillStyle = k; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.strokeStyle = '#04141a'; g.lineWidth = dpr; g.stroke();
        if (on) { g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(px, py, 12 * dpr, 0, 7); g.stroke(); }
        const name = s.names?.length ? `${s.sector} (${s.names.join(', ')})` : s.sector; if (!name) continue;
        g.font = `${s.agents || on ? 600 : 500} ${(on ? 16 : s.agents ? 14 : 12.5) * dpr}px Barlow, sans-serif`;
        const tw = g.measureText(name).width, x0 = px + 9 * dpr, y0 = py - 8 * dpr, h = 17 * dpr;
        if (!on && (pz < 0.22 || boxes.some((b) => x0 < b[2] && x0 + tw > b[0] && y0 < b[3] && y0 + h > b[1]))) continue;
        boxes.push([x0 - 14 * dpr, y0, x0 + tw + 4 * dpr, y0 + h]); g.globalAlpha = on ? 1 : Math.min(1, pz * 1.6); g.lineWidth = 3 * dpr; g.strokeStyle = '#04141a'; g.lineJoin = 'round'; g.strokeText(name, x0, py + 4.5 * dpr); g.fillStyle = on ? '#fff' : s.agents ? '#eef6f1' : '#ffe0a8'; g.fillText(name, x0, py + 4.5 * dpr);
      }
      g.globalAlpha = 1;
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); cv.removeEventListener('wheel', wheel); cv.removeEventListener('keydown', key); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); };
  }, [start, can]);
  return <canvas ref={ref} className={`globe ${can ? 'free' : ''}`} tabIndex={can ? 0 : undefined} role={can ? 'application' : 'img'} aria-label={can ? 'Globe of cities. Arrow keys turn it, Enter opens the city in the middle.' : 'Globe'} />;
}
