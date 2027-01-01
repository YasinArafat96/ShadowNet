// Paints the night view of a city from the sketch in shared/cities.js.
import { CITIES } from '../../../shared/cities.js';

export { CITIES };
const seeded = (text) => { let s = Array.from(text).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 9); return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const inside = (p, x, y) => { let hit = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit; return hit; };
const wet = (c, x, y) => c.water.some((w) => inside(w, x, y) || inside(w, x + 9, y + 5) || inside(w, x - 9, y - 5));
const far = ([a, b, p, q], x, y) => { const dx = p - a, dy = q - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a - t * dx, y - b - t * dy); };

// Main roads join every district to its two nearest neighbours.
export function roads(c) {
  const seen = new Set(), out = [];
  c.places.forEach(([, x, y], i) => c.places.map(([, a, b], j) => [Math.hypot(a - x, b - y), j]).filter(([d]) => d).sort((m, n) => m[0] - n[0]).slice(0, 2).forEach(([, j]) => { const k = [Math.min(i, j), Math.max(i, j)].join(); if (!seen.has(k)) { seen.add(k); out.push([x, y, c.places[j][1], c.places[j][2]]); } }));
  return out;
}
export const placeNear = (city, x, y) => [...CITIES[city].places].sort((a, b) => Math.hypot(a[1] - x, a[2] - y) - Math.hypot(b[1] - x, b[2] - y))[0][0];

export function paintCity(cv, name) {
  const c = CITIES[name], rnd = seeded(name), g = cv.getContext('2d'), k = innerWidth > 860 ? 3 : 2; cv.width = 1000 * k; cv.height = 620 * k; g.scale(k, k);
  const land = g.createRadialGradient(c.core[0], c.core[1], 30, c.core[0], c.core[1], 640); land.addColorStop(0, '#1d4a50'); land.addColorStop(0.5, '#123137'); land.addColorStop(1, '#0a1e25'); g.fillStyle = land; g.fillRect(0, 0, 1000, 620);
  const main = roads(c), blob = (w) => { g.beginPath(); const n = w.length / 2, out = (v, max) => (v === 0 ? -170 : v === max ? max + 170 : v), p = (i) => [out(w[(i % n) * 2], 1000), out(w[(i % n) * 2 + 1], 620)]; let [a, b] = p(0), [d, e] = p(1); g.moveTo((a + d) / 2, (b + e) / 2); for (let i = 1; i <= n; i++) { [a, b] = p(i); [d, e] = p(i + 1); g.quadraticCurveTo(a, b, (a + d) / 2, (b + e) / 2); } g.closePath(); };
  // small streets
  const cos = Math.cos(c.turn), sin = Math.sin(c.turn), P = (u, v) => { const a = u + 13 * Math.sin(v / 90 + c.turn * 9), b = v + 11 * Math.sin(u / 120); return [500 + a * cos - b * sin, 310 + a * sin + b * cos]; };
  g.strokeStyle = '#2d6468'; g.lineWidth = 1; g.globalAlpha = 0.55;
  for (let u = -760; u < 760; u += 36) { g.beginPath(); for (let v = -560; v <= 560; v += 20) g.lineTo(...P(u, v)); g.stroke(); } for (let v = -560; v < 560; v += 28) { g.beginPath(); for (let u = -760; u <= 760; u += 20) g.lineTo(...P(u, v)); g.stroke(); } g.globalAlpha = 1;
  for (const [x, y, a, b] of c.parks) { g.fillStyle = '#174a35'; g.beginPath(); g.ellipse(x, y, a, b, 0.15, 0, 7); g.fill(); for (let i = 0; i < (a * b) / 26; i++) { const t = rnd() * 6.3, r = Math.sqrt(rnd()) * 0.93; g.fillStyle = rnd() > 0.5 ? '#237050' : '#1c5b42'; g.beginPath(); g.arc(x + Math.cos(t) * a * r, y + Math.sin(t) * b * r, 1.6 + rnd() * 1.8, 0, 7); g.fill(); } }
  // water with a lit shore
  for (const w of c.water) { blob(w); g.strokeStyle = '#7fe2c433'; g.lineWidth = 9; g.stroke(); g.fillStyle = '#05141c'; g.fill(); g.strokeStyle = '#7fe2c4aa'; g.lineWidth = 1.3; g.stroke(); g.save(); g.clip(); g.strokeStyle = '#4fa3a52e'; g.lineWidth = 1; for (let i = 0; i < 900; i++) { const x = rnd() * 1000, y = rnd() * 620; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + rnd() * 16, y); g.stroke(); } g.restore(); }
  // main roads and bridges
  for (const [w, col] of [[8, '#04101566'], [5, '#c98f3c'], [2.4, '#ffe2a3']]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; for (const [a, b, d, e] of main) { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); } }
  // buildings, back to front, each with a roof, two walls and lit windows
  const homes = [];
  for (let u = -760; u < 760; u += 36) for (let v = -560; v < 560; v += 28) for (let q = 0; q < 2; q++) { const [x, y] = P(u + 10 + q * 16, v + 14 + (rnd() - 0.5) * 5); if (x < -10 || x > 1010 || y < -5 || y > 640 || rnd() < 0.1 || wet(c, x, y) || c.parks.some(([a, b, r, s]) => ((x - a) / (r + 6)) ** 2 + ((y - b) / (s + 6)) ** 2 < 1) || main.some((m) => far(m, x, y) < 9)) continue; const d = Math.hypot(x - c.core[0], y - c.core[1]); homes.push([x, y, 9 + rnd() * 5, 7 + rnd() * 5, 3 + rnd() * 7 + Math.max(0, 1 - d / 210) ** 1.4 * (22 + rnd() * 46)]); }
  homes.sort((a, b) => a[1] - b[1]);
  for (const [x, y, w, d, h] of homes) { const t = 0.75 + rnd() * 0.5, tone = (a, b, e) => `rgb(${a * t},${b * t},${e * t})`; g.fillStyle = '#0005'; g.fillRect(x - w / 2 + 4, y - d / 2 + 3, w, d); g.fillStyle = tone(22, 60, 68); g.fillRect(x - w / 2, y + d / 2 - h, w, h); g.fillStyle = tone(52, 112, 116); g.fillRect(x - w / 2, y - d / 2 - h, w, d); g.strokeStyle = '#a7efdf3d'; g.lineWidth = 0.6; g.strokeRect(x - w / 2, y - d / 2 - h, w, d);
    for (let r = 3; r < h - 1; r += 3.2) for (let s = 1.6; s < w - 1.4; s += 2.8) if (rnd() > 0.52) { g.fillStyle = rnd() > 0.25 ? '#ffd88acc' : '#bff3ffbb'; g.fillRect(x - w / 2 + s, y + d / 2 - r, 1.3, 1.5); } }
  const dark = g.createRadialGradient(500, 310, 240, 500, 310, 640); dark.addColorStop(0, '#0000'); dark.addColorStop(1, '#020a0ecc'); g.fillStyle = dark; g.fillRect(0, 0, 1000, 620);
}
