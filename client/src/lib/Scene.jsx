// Moving pictures for ShadowNet, all drawn by code: page scenes, agent
// portraits and menu icons. Nothing here is security logic.
import { isStill } from './motion.js';
import { useEffect, useRef } from 'react';

const TAU = Math.PI * 2, HEX = '0123456789ABCDEF';
const rand = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const ring = (g, x, y, r, a = 0, b = TAU) => { g.beginPath(); g.arc(x, y, Math.max(0, r), a, b); g.stroke(); };

// Each scene gets: g canvas, W/H size, t seconds, c(alpha) light colour, u pixel unit
const SCENES = {
  dispatches({ g, W, H, t, c, u }) { // cipher rain
    const s = 21 * u; g.font = `${14 * u}px "IBM Plex Mono",monospace`;
    for (let x = 0, i = 0; x < W; x += s, i++) { const v = 2 + rand(i) * 6, len = 7 + rand(i + 9) * 9, head = (t * v + rand(i + 3) * 60) % (H / s + len);
      for (let k = 0; k < len; k++) { const row = Math.floor(head) - k; if (row < 0 || row * s > H) continue; g.fillStyle = k ? c(0.55 * (1 - k / len)) : '#fff4d6'; g.fillText(HEX[Math.floor(rand(i * 31 + row * 7 + Math.floor(t * 2 + k)) * 16)], x, row * s + s); } }
  },
  dossier({ g, H, cx, cy, R, t, c, u }) { // fingerprint under a scanner
    const scan = (Math.sin(t * 1.1) * 0.5 + 0.5) * 2.7 - 1.35; g.lineWidth = Math.max(1.4 * u, R / 58); g.lineCap = 'round';
    for (let i = 1; i <= 17; i++) for (let k = 0; k < 54; k++) { if (rand(i * 71 + Math.floor(k / 5)) < 0.13) continue;
      const p = (a) => { const w = 1 + 0.055 * Math.sin(a * 3 + i * 0.5) + 0.03 * Math.sin(a * 5 - i), r = (i / 17) * R * w; return [cx + Math.cos(a) * r * 0.78 + R * 0.03 * Math.sin(i), cy + Math.sin(a) * r * 1.12 + (1 - i / 17) * R * 0.14]; };
      const a = p((k / 54) * TAU), b = p(((k + 1.05) / 54) * TAU), d = Math.abs((a[1] - cy) / R - scan); g.strokeStyle = c(0.3 + 0.7 * Math.max(0, 1 - d * 4)); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    const y = cy + scan * R, gr = g.createLinearGradient(0, y - R * 0.3, 0, y); gr.addColorStop(0, c(0)); gr.addColorStop(1, c(0.22)); g.fillStyle = gr; g.fillRect(cx - R, y - R * 0.3, R * 2, R * 0.3); g.fillStyle = '#fff4d6'; g.fillRect(cx - R, y, R * 2, 2 * u);
    g.strokeStyle = c(0.9); g.lineWidth = 2 * u; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = cx + a * R * 1.05, Y = cy + b * R * 1.24, L = R * 0.2; g.beginPath(); g.moveTo(X - a * L, Y); g.lineTo(X, Y); g.lineTo(X, Y - b * L); g.stroke(); }
  },
  keys({ g, cx, cy, R, t, c, u }) { // cipher machine rotors
    [1, 0.78, 0.56, 0.34].forEach((k, i) => { const r = R * k, n = 26 - i * 4, turn = t * (i % 2 ? -0.22 : 0.16) * (i + 1); g.strokeStyle = c(0.75); g.lineWidth = 1.6 * u; ring(g, cx, cy, r); g.strokeStyle = c(0.28); ring(g, cx, cy, r * 0.86);
      g.font = `600 ${Math.max(9 * u, R * 0.075)}px "IBM Plex Mono",monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let j = 0; j < n; j++) { const a = (j / n) * TAU + turn, hot = Math.abs(((a + Math.PI / 2) % TAU + TAU) % TAU) < 0.16; g.fillStyle = hot ? '#fff4d6' : c(0.6); g.save(); g.translate(cx + Math.cos(a) * r * 0.93, cy + Math.sin(a) * r * 0.93); g.rotate(a + Math.PI / 2); g.fillText(String.fromCharCode(65 + ((j * 7 + i * 5) % 26)), 0, 0); g.restore(); } });
    g.fillStyle = '#f0b95b'; g.beginPath(); g.moveTo(cx, cy - R * 0.84); g.lineTo(cx - 7 * u, cy - R * 1.08); g.lineTo(cx + 7 * u, cy - R * 1.08); g.fill(); g.textAlign = 'start'; g.textBaseline = 'alphabetic';
  },
  deadman({ g, W, H, t, c, u }) { // heartbeat
    const f = (x) => { const p = ((x % 1) + 1) % 1; return p < 0.08 ? -0.12 * Math.sin((p / 0.08) * Math.PI) : p < 0.14 ? 0.16 * ((p - 0.08) / 0.06) : p < 0.18 ? 0.16 - 1.05 * ((p - 0.14) / 0.04) : p < 0.23 ? -0.89 + 1.3 * ((p - 0.18) / 0.05) : p < 0.27 ? 0.41 * (1 - (p - 0.23) / 0.04) : p < 0.45 && p > 0.32 ? -0.18 * Math.sin(((p - 0.32) / 0.13) * Math.PI) : 0; };
    g.strokeStyle = c(0.12); g.lineWidth = u; for (let x = 0; x < W; x += 24 * u) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 24 * u) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const step = 3 * u, beat = 300 * u, move = t * 190 * u; g.lineWidth = 2.6 * u; g.lineJoin = 'round'; // the whole line flows left
    for (let x = 0; x < W; x += step) { g.strokeStyle = c(0.15 + 0.85 * (x / W)); g.beginPath(); g.moveTo(x, H * 0.55 + f((x + move) / beat) * H * 0.38); g.lineTo(x + step, H * 0.55 + f((x + step + move) / beat) * H * 0.38); g.stroke(); }
  },
  directives({ g, cx, cy, R, t, c, u }) { // three keys turning together
    [-1, 0, 1].forEach((i) => { const x = cx + i * R * 0.95, r = R * 0.4, p = (t * 0.35 + (i + 1) * 0.16) % 1.6, k = Math.min(1, Math.max(0, (p - 0.2) / 0.25)), e = k * k * (3 - 2 * k), on = k === 1; g.strokeStyle = on ? '#f0b95b' : c(0.7); g.lineWidth = 3 * u; ring(g, x, cy, r); g.strokeStyle = c(0.25); g.lineWidth = u; for (let j = 0; j < 24; j++) { const a = (j / 24) * TAU; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 1.12); g.lineTo(x + Math.cos(a) * r * 1.24, cy + Math.sin(a) * r * 1.24); g.stroke(); }
      g.save(); g.translate(x, cy); g.rotate((e * Math.PI) / 2); g.fillStyle = on ? '#f0b95b' : c(0.85); g.beginPath(); g.arc(0, -r * 0.34, r * 0.24, 0, TAU); g.fill(); g.fillRect(-r * 0.09, -r * 0.3, r * 0.18, r * 0.95); g.fillRect(0, r * 0.32, r * 0.26, r * 0.11); g.fillRect(0, r * 0.52, r * 0.2, r * 0.11); g.restore(); });
  },
  voice({ g, W, H, t, c, u }) { // a voice that changes its shape
    const n = 72, k = 0.5 + 0.5 * Math.sin(t * 0.7); for (let i = 0; i < n; i++) { const x = (i + 0.5) / n, a = Math.abs(Math.sin(i * 0.5 + t * 3) * Math.sin(i * 0.13 + t)), b = ((i * 7 + Math.floor(t * 6)) % 9) / 9, h = H * (0.05 + 0.4 * (a * (1 - k) + b * k) * Math.sin(Math.PI * x)); g.fillStyle = i / n < k ? '#f0b95b' : c(0.75); g.fillRect(x * W - 3 * u, H * 0.5 - h, 6 * u, h * 2); }
  },
  missions({ g, W, H, cx, cy, R, t, c, u }) { // files with a target that moves from one to the next
    for (let i = 0; i < 5; i++) { const x = W * (0.24 + i * 0.17), y = H * (0.5 + 0.1 * Math.sin(i * 2.1 + t * 0.4)), w = H * 0.34, h = H * 0.44; g.save(); g.translate(x, y); g.rotate(Math.sin(i * 4) * 0.12); g.fillStyle = '#c9ad6f'; g.fillRect(-w / 2, -h / 2 - 9 * u, w * 0.45, 12 * u); g.fillStyle = i % 2 ? '#d8bf85' : '#cdb277'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#2a2010'; for (let k = 0; k < 4; k++) g.fillRect(-w * 0.36, -h * 0.05 + k * h * 0.12, w * (0.45 + rand(i * 5 + k) * 0.27), 5 * u); g.fillStyle = '#a3221b'; g.fillRect(-w * 0.36, -h * 0.34, w * 0.42, 9 * u); g.restore(); }
    const p = (t * 0.32) % 5, i = Math.floor(p), k = Math.min(1, (p - i) * 3), e = k * k * (3 - 2 * k), X = W * (0.24 + ((i + 4) % 5) * 0.17) * (1 - e) + W * (0.24 + i * 0.17) * e, Y = H * 0.5; g.strokeStyle = '#ff5a4a'; g.lineWidth = 3 * u; ring(g, X, Y, H * 0.2); ring(g, X, Y, H * 0.1); g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(X + a * H * 0.13, Y + b * H * 0.13); g.lineTo(X + a * H * 0.27, Y + b * H * 0.27); } g.stroke();
  },
  transport({ g, W, H, t, c, u }) { // planes over a night runway
    for (let i = 0; i < 26; i++) { const k = ((i / 26 + t * 0.06) % 1) ** 2.2, y = H * (0.5 + k * 0.6); for (const s of [-1, 1]) { g.fillStyle = `rgba(240,185,91,${0.2 + k})`; const r = (1.4 + k * 7) * u; g.beginPath(); g.arc(W * 0.72 + s * (W * 0.02 + k * W * 0.34), y, r, 0, TAU); g.fill(); } g.fillStyle = c(0.15 + k * 0.5); g.fillRect(W * 0.72 - k * 7 * u, y, k * 14 * u, k * 12 * u); }
    for (let i = 0; i < 3; i++) { const p = (t * 0.07 + i * 0.36) % 1.15, x = W * (0.3 + p * 0.8), y = H * (0.5 - p * 0.42 + i * 0.05), s = (0.5 + p * 0.5) * u; g.save(); g.translate(x, y); g.rotate(-0.42); g.scale(s, s); g.fillStyle = '#e9f2ec'; g.beginPath(); for (const [a, b] of [[34, 0], [10, 4], [-6, 26], [-13, 26], [-5, 4], [-26, 3], [-31, 11], [-34, 0], [-31, -5], [-26, -3], [-5, -4], [4, -9], [10, -4]]) g.lineTo(a, b); g.fill(); g.restore(); if (Math.sin(t * 6 + i * 2) > 0.6) { g.fillStyle = '#ff5a4a'; g.beginPath(); g.arc(x, y, 3.5 * u, 0, TAU); g.fill(); } }
  },
  imagedrop({ g, W, H, t }) { // a picture whose pixels carry bits
    const s = Math.max(10, H / 15); for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) { const i = Math.floor(x / s), j = Math.floor(y / s), v = y / H, d = Math.hypot(x - W * 0.8, y - H * 0.55) / H, on = rand(i * 13 + j * 57 + Math.floor(t * 1.4 + rand(i + j * 9))) > 0.93;
      const col = d < 0.2 ? [255, 214, 140] : v < 0.62 ? [40 + v * 300, 50 + v * 90, 96 + v * 20] : [50 + (1 - v) * 180, 46 + (1 - v) * 80, 92]; g.fillStyle = on ? '#fff4d6' : `rgba(${col.map((k) => Math.floor(k + rand(i + j * 40) * 22))},.8)`; g.fillRect(x, y, s - 1.5, s - 1.5); }
  },
  analysis({ g, cx, cy, R, t, c, u }) { // point addition on an elliptic curve
    const S = R / 2.6, f = (x) => x ** 3 - 3 * x + 4, P = (x, y) => [cx + x * S, cy - y * S * 0.42]; g.strokeStyle = c(0.14); g.lineWidth = u; for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(cx + i * S * 0.5, cy - R * 1.2); g.lineTo(cx + i * S * 0.5, cy + R * 1.2); g.moveTo(cx - R * 1.3, cy + i * S * 0.42); g.lineTo(cx + R * 1.3, cy + i * S * 0.42); g.stroke(); }
    g.strokeStyle = c(0.95); g.lineWidth = 2.6 * u; for (const q of [1, -1]) { g.beginPath(); let open = false; for (let x = -2.2; x <= 2.6; x += 0.02) { const v = f(x); if (v < 0) continue; const a = P(x, q * Math.sqrt(v)); open ? g.lineTo(...a) : g.moveTo(...a); open = true; } g.stroke(); }
    const x1 = -1.6 + 0.5 * Math.sin(t * 0.5), x2 = 0.7 + 0.5 * Math.sin(t * 0.37), y1 = Math.sqrt(f(x1)), y2 = Math.sqrt(f(x2)), m = (y2 - y1) / (x2 - x1), x3 = m * m - x1 - x2, y3 = y1 + m * (x3 - x1); g.strokeStyle = '#f0b95b'; g.lineWidth = 1.6 * u; g.setLineDash([6 * u, 5 * u]); g.beginPath(); g.moveTo(...P(-2.9, y1 + m * (-2.9 - x1))); g.lineTo(...P(2.9, y1 + m * (2.9 - x1))); g.moveTo(...P(x3, y3)); g.lineTo(...P(x3, -y3)); g.stroke(); g.setLineDash([]);
    for (const [a, b, k] of [[x1, y1, '#fff4d6'], [x2, y2, '#fff4d6'], [x3, y3, '#f0b95b'], [x3, -y3, '#ff6a5e']]) { g.fillStyle = k; g.beginPath(); g.arc(...P(a, b), 5 * u, 0, TAU); g.fill(); }
  },
  console({ g, cx, cy, R, t, c, u }) { // radar
    const a0 = t * 1.1; g.lineWidth = 1.4 * u; g.strokeStyle = c(0.4); for (const k of [0.3, 0.55, 0.8, 1.05]) ring(g, cx, cy, R * k); g.beginPath(); g.moveTo(cx - R * 1.05, cy); g.lineTo(cx + R * 1.05, cy); g.moveTo(cx, cy - R * 1.05); g.lineTo(cx, cy + R * 1.05); g.stroke();
    for (let i = 0; i < 44; i++) { g.fillStyle = c(0.34 * (1 - i / 44)); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 1.05, a0 - (i + 1) * 0.03, a0 - i * 0.03); g.fill(); }
    for (let i = 0; i < 7; i++) { const a = rand(i + 2) * TAU, r = R * (0.25 + rand(i + 20) * 0.75), gone = (((a0 - a) % TAU) + TAU) % TAU / TAU; g.fillStyle = i === 3 ? `rgba(255,98,87,${1 - gone * 0.8})` : `rgba(255,244,214,${1 - gone})`; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, (3 + 3 * (1 - gone)) * u, 0, TAU); g.fill(); }
  },
  tamper({ g, W, H, t, c, u }) { // one flipped bit
    const s = 25 * u, n = Math.ceil(W / s), hx = Math.floor(n * (W > H * 2 ? 0.8 : 0.5)), hy = Math.floor(H / s / 2), beat = (t * 0.7) % 1; g.font = `600 ${15 * u}px "IBM Plex Mono",monospace`;
    for (let i = 0; i < n; i++) for (let j = 0; j * s < H; j++) { const d = Math.hypot(i - hx, j - hy), wave = Math.max(0, 1 - Math.abs(d - beat * 12) * 0.7) * (1 - beat), hot = d < 0.5; if (hot) { g.fillStyle = '#d92c22'; g.fillRect(i * s - 6 * u, j * s + 3 * u, s, s); } g.fillStyle = hot ? '#fff' : wave > 0.1 ? `rgba(255,120,108,${0.4 + wave})` : c(0.3 + rand(i * 5 + j) * 0.25); g.fillText(hot ? (Math.floor(t * 3) % 2 ? '1' : '0') : rand(i * 17 + j * 91) > 0.5 ? '1' : '0', i * s, j * s + s * 0.86); }
  },
  burn({ g, cx, cy, R, t, u }) { // a burning letter
    const w = R * 1.35, h = R * 1.75, p = (t * 0.12) % 0.84, edge = (x) => cy + h / 2 - p * h * 1.15 + Math.sin(x * 0.045 / u + 1) * 9 * u + Math.sin(x * 0.13 / u) * 5 * u; g.save(); g.translate(cx, cy); g.rotate(-0.08); g.translate(-cx, -cy); const x0 = cx - w / 2;
    g.beginPath(); g.moveTo(x0, cy - h / 2); g.lineTo(x0 + w, cy - h / 2); for (let x = w; x >= 0; x -= 3 * u) g.lineTo(x0 + x, Math.max(cy - h / 2, Math.min(cy + h / 2, edge(x)))); g.closePath(); g.save(); g.clip(); g.fillStyle = '#e3d3a8'; g.fillRect(x0, cy - h / 2, w, h); g.fillStyle = '#2a2010'; for (let i = 0; i < 9; i++) g.fillRect(x0 + w * 0.12, cy - h * 0.36 + i * h * 0.085, w * (0.45 + rand(i) * 0.3), 4 * u); g.fillStyle = '#a3221b'; g.fillRect(x0 + w * 0.12, cy - h * 0.445, w * 0.3, 8 * u); g.restore();
    for (const [lw, k] of [[14, 'rgba(255,110,20,.25)'], [6, 'rgba(255,150,40,.85)'], [2, '#fff0b8']]) { g.strokeStyle = k; g.lineWidth = lw * u; g.beginPath(); for (let x = 0; x <= w; x += 3 * u) { const y = edge(x); if (y < cy - h / 2 || y > cy + h / 2) { g.moveTo(x0 + x, y); continue; } g.lineTo(x0 + x, y); } g.stroke(); } g.restore();
    for (let i = 0; i < 26; i++) { const l = (t * (0.25 + rand(i) * 0.3) + rand(i + 5)) % 1; g.fillStyle = `rgba(255,${150 + rand(i) * 80},70,${1 - l})`; g.fillRect(cx - w / 2 + rand(i + 8) * w + Math.sin(l * 7 + i) * 12 * u, edge(rand(i + 8) * w) - l * R * 0.9, 3 * u, 3 * u); }
  },
  decoy({ g, W, H, t, c, u }) { // the same screen, two faces
    const x = W * 0.12, y = H * 0.16, w = W * 0.76, h = H * 0.68, cut = x + w * (0.5 + 0.38 * Math.sin(t * 0.8)); g.save(); g.beginPath(); g.rect(x, y, cut - x, h); g.clip(); g.fillStyle = '#04131a'; g.fillRect(x, y, w, h); g.strokeStyle = c(0.8); g.lineWidth = 1.5 * u; g.strokeRect(x, y, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = i === 2 ? '#a3221b' : c(0.2 + rand(i) * 0.5); g.fillRect(x + w * 0.07, y + h * (0.14 + i * 0.085), w * (0.3 + rand(i + 4) * 0.55), 5 * u); } g.restore();
    g.save(); g.beginPath(); g.rect(cut, y, x + w - cut, h); g.clip(); g.fillStyle = '#f3f4f6'; g.fillRect(x, y, w, h); g.fillStyle = '#1f4e8c'; g.fillRect(x, y, w, h * 0.17); g.fillStyle = '#c9ced6'; for (let i = 0; i < 6; i++) { g.fillRect(x + w * 0.07, y + h * (0.3 + i * 0.11), w * 0.25, 5 * u); g.fillRect(x + w * 0.42, y + h * (0.3 + i * 0.11), w * 0.18, 5 * u); g.fillRect(x + w * 0.72, y + h * (0.3 + i * 0.11), w * 0.18, 5 * u); } g.restore(); g.fillStyle = '#f0b95b'; g.fillRect(cut - 1.5 * u, y - 8 * u, 3 * u, h + 16 * u);
  },
};

export function Scene({ kind, className = 'scene' }) {
  const ref = useRef();
  useEffect(() => {
    const draw = SCENES[kind], cv = ref.current; if (!draw) return;
    const g = cv.getContext('2d'), still = isStill() && kind !== 'deadman'; let raf, last = 0, seen = true;
    const paint = (ms) => {
      const u = Math.min(2, devicePixelRatio || 1), W = Math.round(cv.clientWidth * u), H = Math.round(cv.clientHeight * u); if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } else g.clearRect(0, 0, W, H);
      const rgb = { amber: '244,182,63', crimson: '255,106,94' }[document.documentElement.dataset.posture] ?? '127,226,196', wide = W > H * 2 && !!cv.closest('.banner'); // page banners keep the picture on the right
      draw({ g, W, H, t: ms / 1000 + 4, u, c: (a) => `rgba(${rgb},${a})`, cx: wide ? W * 0.8 : W / 2, cy: H / 2, R: Math.min(wide ? W : W * 0.92, H) * (kind === 'directives' ? 0.33 : kind === 'burn' ? 0.5 : 0.4) });
    };
    const loop = (ms) => { raf = requestAnimationFrame(loop); if (seen && ms - last > 38) { last = ms; paint(ms); } };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); io.observe(cv);
    const ro = new ResizeObserver(() => still && paint(0)); ro.observe(cv);
    if (!still) raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, [kind]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

// The same codename always gets the same silhouette.
const HATS = [
  'M11 21h26l-2-3h-2l-2-9c-3-2-5 0-7 0s-4-2-7 0l-2 9h-2z', // fedora
  'M15 20c0-9 4-12 9-12s9 3 9 12c-5-3-13-3-18 0z', // beanie
  'M10 34c-2-20 6-27 14-27s16 7 14 27l-5-4c2-12-2-16-9-16s-11 4-9 16z', // hood
  'M14 21c0-8 4-12 10-12s10 4 10 11l7 2c-8 2-19 1-27-1z', // cap
  'M14 27c-3-14 4-19 11-18s11 6 9 19c-1-6-3-9-6-10-4 2-9 2-12 1-1 2-2 5-2 8z', // hair
];
const TONES = ['#2f7f78', '#b5762b', '#8f3a3a', '#4a6793', '#6f7a3c', '#7a5580'];
export function Portrait({ name = '?', size = 44 }) {
  const n = Array.from(name).reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 7), tone = TONES[n % 6];
  return <svg className="portrait" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <rect width="48" height="48" fill={tone} /><circle cx="33" cy="15" r="17" fill="#fff" opacity=".16" />
    <path d="M4 48c1-11 9-13 14-14h12c5 1 13 3 14 14z" fill="#0b1418" /><path d="M18 34l6 8 6-8-2-2h-8z" fill={tone} opacity=".75" /><path d="M24 40l-2 8h4z" fill="#0b1418" />
    <path d="M16 20c0 9 3 15 8 15s8-6 8-15c0-5-3-8-8-8s-8 3-8 8z" fill="#17262b" /><path d={HATS[(n >> 4) % 5]} fill="#060c0f" />
    {(n >> 7) % 3 ? <path d="M17 23h6v3h-5zM25 23h6l-1 3h-5z" fill="#e9f2ec" opacity=".85" /> : <path d="M32 20c0 9-3 15-8 15 3-3 4-8 4-15z" fill="#fff" opacity=".14" />}
  </svg>;
}

const ICONS = {
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6', voice: 'M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4', missions: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7a5 5 0 100 10 5 5 0 000-10zM12 1v5M12 18v5M1 12h5M18 12h5', transport: 'M10 13L3 10l1-1 8 1 5-5c1-1 3-1 3 0s0 2-1 3l-5 5 1 8-1 1-3-7-4 4v3l-1 1-1-4-4-1 1-1h3z', situation: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', dispatches: 'M3 6h18v13H3zM3 7l9 7 9-7', dossier: 'M4 4h6l2 3h8v13H4zM12 11a2 2 0 100 4 2 2 0 000-4M8 18c1-3 7-3 8 0', keys: 'M8 8a4 4 0 100 8 4 4 0 000-8zM12 12h9M18 12v4M21 12v3', deadman: 'M2 12h5l2-6 4 13 3-9 1 2h5', directives: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3M12 14v3', imagedrop: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M16 9h.01', analysis: 'M9 3h6M10 3v6l-5 10h14L14 9V3M8 15h8', console: 'M12 12l6-6M12 3a9 9 0 109 9M12 8a4 4 0 104 4', guide: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14', tamper: 'M12 3l9 17H3zM12 9v5M12 17h.01',
};
export const Icon = ({ name }) => <svg className="icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>;
