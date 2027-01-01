// EXTRA 3: the pictures that carry a message. Every cover is painted here from a
// number (the seed), so the same number always gives the same scene. Fine film
// grain is added to each picture. Real photos have it too, and it covers the
// tiny changes that a hidden message makes.
export const W = 800, H = 450;
const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const wash = (g, y0, y1, stops) => { const f = g.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); g.fillStyle = f; g.fillRect(0, y0, W, y1 - y0); };
const glow = (g, x, y, r, color, a = 1) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, color); f.addColorStop(1, color + '00'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
const disc = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const shape = (g, color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const hills = (g, r, color, base, tall, wild) => { const p = [r() * 9, r() * 9, r() * 9], pts = [[0, H]]; for (let x = 0; x <= W; x += 6) pts.push([x, base - tall * (0.5 + 0.28 * Math.sin(x / 130 + p[0]) + 0.16 * Math.sin(x / 47 + p[1]) + wild * 0.06 * Math.sin(x / 13 + p[2]))]); shape(g, color, [...pts, [W, H]]); };
const stars = (g, r, n, bottom) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(255,246,222,${0.2 + r() * 0.7})`; const s = r() < 0.08 ? 2 : 1.1; g.fillRect(r() * W, r() ** 1.4 * bottom, s, s); } };

export const SCENES = {
  harbour: ['Harbour', (g, r) => {
    const sun = 160 + r() * 480; wash(g, 0, 286, ['#17294a', '#7c4668', '#d8735f', '#f8c073']); glow(g, sun, 256, 230, '#ffdf9c', 0.75); disc(g, sun, 254, 34, '#fff0c2');
    hills(g, r, '#7b4f6a', 286, 96, 1); hills(g, r, '#533f5f', 288, 60, 1); hills(g, r, '#2f2b4a', 290, 30, 1); wash(g, 286, H, ['#c9785f', '#5b4a6b', '#1b2942', '#101a2e']);
    for (let i = 0; i < 420; i++) { const y = 289 + r() ** 1.5 * 156, spread = 18 + (y - 286) * 0.75; g.fillStyle = `rgba(255,218,150,${0.1 + r() * 0.35})`; g.fillRect(sun + (r() + r() - 1) * spread - 8, y, 6 + r() * 26, 1.3); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(16,24,44,${r() * 0.25})`; g.fillRect(r() * W, 292 + r() * 156, 14 + r() * 50, 1.2); }
    const boats = [...Array(4)].map((_, i) => [70 + i * 190 + r() * 90, 312 + r() * 92]).sort((a, b) => a[1] - b[1]);
    for (const [x, y] of boats) { const s = 0.35 + (y - 300) / 105, ink = '#0d1526'; g.globalAlpha = 0.35; shape(g, ink, [[x - 34 * s, y + 13 * s], [x + 40 * s, y + 13 * s], [x + 6 * s, y + 70 * s]]); g.globalAlpha = 1; shape(g, ink, [[x - 44 * s, y], [x + 48 * s, y - 3 * s], [x + 32 * s, y + 14 * s], [x - 32 * s, y + 14 * s]]); g.fillStyle = ink; g.fillRect(x - 1.5 * s, y - 84 * s, 3 * s, 84 * s); shape(g, '#ead9bb', [[x + 4 * s, y - 80 * s], [x + 40 * s, y - 8 * s], [x + 4 * s, y - 8 * s]]); shape(g, '#c9b48f', [[x - 4 * s, y - 70 * s], [x - 28 * s, y - 8 * s], [x - 4 * s, y - 8 * s]]); }
    for (let i = 0; i < 7; i++) { const x = 90 + r() * 620, y = 50 + r() * 120; g.strokeStyle = '#1c2238'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 9, y - 4); g.quadraticCurveTo(x - 3, y - 7, x, y); g.quadraticCurveTo(x + 3, y - 7, x + 9, y - 4); g.stroke(); }
  }],
  skyline: ['City at night', (g, r) => {
    wash(g, 0, 330, ['#060b1d', '#14204a', '#3a3568', '#8a5470']); stars(g, r, 150, 200); const mx = 120 + r() * 560; glow(g, mx, 86, 150, '#fff2cf', 0.45); disc(g, mx, 86, 26, '#fbf0d2'); disc(g, mx - 8, 80, 5, '#e6d7b3'); disc(g, mx + 9, 93, 3.5, '#e6d7b3');
    [['#2c2c58', 110, 170], ['#1a1d42', 80, 210], ['#0c1130', 40, 190]].forEach(([c, low, tall], l) => { for (let x = -20; x < W;) { const w = 34 + r() * 46, h = low + r() * tall * (0.45 + l * 0.12), y = 350 - h; g.fillStyle = c; g.fillRect(x, y, w, h); if (r() < 0.35) { g.fillRect(x + w / 2 - 1.2, y - 26, 2.4, 26); disc(g, x + w / 2, y - 27, 2, '#ff6a55'); } else if (r() < 0.3) shape(g, c, [[x, y], [x + w / 2, y - 18], [x + w, y]]);
      if (l) for (let a = x + 5; a < x + w - 6; a += 8) for (let b = y + 8; b < 344; b += 11) if (r() < 0.34) { g.fillStyle = r() < 0.8 ? `rgba(255,${196 + r() * 40},120,${0.35 + r() * 0.6})` : 'rgba(170,214,255,.7)'; g.fillRect(a, b, 3.6, 5.6); } x += w + (l ? r() * 5 : -2); } });
    wash(g, 348, H, ['#1a1c3f', '#0a0f26', '#060918']); for (let i = 0; i < 520; i++) { const x = r() * W, y = 350 + r() ** 1.3 * 98; g.fillStyle = r() < 0.75 ? `rgba(255,205,125,${r() * 0.42})` : `rgba(150,190,255,${r() * 0.3})`; g.fillRect(x, y, 4 + r() * 20, 1.3); }
    g.fillStyle = '#05070f'; g.fillRect(0, 345, W, 5); for (let x = 20; x < W; x += 54) { glow(g, x, 340, 20, '#ffd58a', 0.6); disc(g, x, 340, 1.8, '#fff0c4'); }
  }],
  desert: ['Desert caravan', (g, r) => {
    const sun = 200 + r() * 400; wash(g, 0, 340, ['#3f6f94', '#93a9a4', '#edc48a', '#f6ae66', '#f0a35c']); glow(g, sun, 170, 260, '#fff1c4', 0.8); disc(g, sun, 168, 30, '#fffae3');
    shape(g, '#c98a5c', [[90 + r() * 60, 262], [190 + r() * 40, 178], [290 + r() * 30, 262]]); shape(g, '#b87a50', [[250, 264], [322, 210], [392, 264]]); hills(g, r, '#dd9a58', 300, 60, 0);
    const crest = r() * 5, ridge = (x) => 322 + 24 * Math.sin(x / 150 + crest) + 8 * Math.sin(x / 61); const top = []; for (let x = 0; x <= W; x += 5) top.push([x, ridge(x)]); shape(g, '#c2743d', [...top, [W, H], [0, H]]);
    const lee = []; for (let x = 0; x <= W; x += 5) lee.push([x, ridge(x) + 20 + 30 * Math.sin(x / 95 + 1) ** 2]); shape(g, '#a55c31', [...lee, [W, H], [0, H]]); hills(g, r, '#7a3f24', 440, 50, 0);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,214,150' : '92,44,20'},${r() * 0.16})`; g.fillRect(r() * W, 326 + r() * 124, 8 + r() * 36, 1); }
    const n = 5, at = 190 + r() * 120; for (let i = 0; i < n; i++) { const x = at + i * 66, y = ridge(x) + 1, k = '#33180f', q = (a, b, c, d) => g.fillRect(x + a, y + b, c, d); g.fillStyle = k; for (const [a, d] of [[-15, 0], [-9, 1], [9, 0], [15, 1]]) q(a, -20 - d, 2.6, 21); g.beginPath(); g.ellipse(x, y - 25, 19, 8, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x - 1, y - 33, 8, 8, 0, 0, 7); g.fill(); g.lineWidth = 4.5; g.strokeStyle = k; g.beginPath(); g.moveTo(x + 17, y - 26); g.quadraticCurveTo(x + 27, y - 25, x + 27, y - 42); g.stroke(); g.beginPath(); g.ellipse(x + 31, y - 43, 6.5, 3.4, 0.15, 0, 7); g.fill(); if (i % 2 === 0) { disc(g, x - 1, y - 53, 4, k); shape(g, k, [[x - 7, y - 36], [x - 3, y - 50], [x + 3, y - 50], [x + 7, y - 36]]); } g.globalAlpha = 0.3; g.beginPath(); g.ellipse(x - 26, y + 7, 34, 3.4, 0.05, 0, 7); g.fill(); g.globalAlpha = 1; }
  }],
  station: ['Snowy station', (g, r) => {
    wash(g, 0, 330, ['#101a30', '#24344f', '#50627c', '#8b98a6']); hills(g, r, '#3a4a63', 300, 90, 1); hills(g, r, '#26354c', 312, 50, 1);
    for (let i = 0; i < 34; i++) { const x = r() * W, s = 0.6 + r() * 0.9, y = 316 + r() * 10; for (let k = 0; k < 3; k++) { shape(g, '#162236', [[x - (15 - k * 4) * s, y - k * 13 * s], [x + (15 - k * 4) * s, y - k * 13 * s], [x, y - (24 + k * 13) * s]]); shape(g, '#c3d0dc', [[x - 5 * s, y - (14 + k * 13) * s], [x + 3 * s, y - (15 + k * 13) * s], [x, y - (24 + k * 13) * s]]); } }
    wash(g, 318, H, ['#b9c6d3', '#dfe7ed', '#8fa0b4']); g.fillStyle = '#2a211f'; g.fillRect(90, 206, 300, 118); g.fillStyle = '#3b2d28'; g.fillRect(90, 206, 300, 10); shape(g, '#e6edf2', [[66, 208], [112, 158], [368, 158], [414, 208]]); shape(g, '#a9b7c5', [[66, 208], [414, 208], [410, 215], [70, 215]]);
    for (const x of [116, 176, 298, 350]) { glow(g, x + 13, 256, 60, '#ffca72', 0.5); g.fillStyle = '#ffd98d'; g.fillRect(x, 236, 27, 38); g.fillStyle = '#4a3527'; g.fillRect(x + 12, 236, 2.6, 38); g.fillRect(x, 253, 27, 2.6); } g.fillStyle = '#5b3c28'; g.fillRect(228, 236, 44, 88); g.fillStyle = '#ffcf80'; g.fillRect(236, 244, 28, 26); disc(g, 250, 190, 13, '#f7efda'); g.strokeStyle = '#231a16'; g.lineWidth = 2; const hr = r() * 6; g.beginPath(); g.moveTo(250, 190); g.lineTo(250 + 6 * Math.cos(hr), 190 + 6 * Math.sin(hr)); g.moveTo(250, 190); g.lineTo(250 + 9 * Math.cos(hr * 3), 190 + 9 * Math.sin(hr * 3)); g.stroke();
    g.fillStyle = '#6d7c8f'; g.fillRect(0, 324, W, 13); g.fillStyle = '#eef3f6'; g.fillRect(0, 321, W, 6); for (const x of [470, 610, 750]) { glow(g, x, 214, 120, '#ffd994', 0.55); g.fillStyle = '#141b27'; g.fillRect(x - 2, 214, 4, 110); g.fillRect(x - 9, 206, 18, 4); disc(g, x, 214, 6, '#fff3cd'); glow(g, x, 330, 60, '#ffe2a6', 0.35); }
    g.strokeStyle = '#4a5566'; g.lineWidth = 3; for (const [a, b] of [[372, 368], [404, 398]]) { g.beginPath(); g.moveTo(0, a); g.lineTo(W, b); g.stroke(); } g.strokeStyle = '#6b5a4d'; g.lineWidth = 4; for (let x = -6; x < W; x += 26) { g.beginPath(); g.moveTo(x + 8, 366); g.lineTo(x - 6, 411); g.stroke(); }
    const px = 520 + r() * 60; g.fillStyle = '#10151f'; shape(g, '#10151f', [[px - 9, 322], [px - 6, 284], [px + 6, 284], [px + 10, 322]]); disc(g, px, 278, 5.5, '#10151f'); g.fillRect(px - 9, 273, 18, 2.4); g.fillRect(px - 5, 266, 10, 8); g.fillRect(px + 13, 308, 13, 14);
    for (let i = 0; i < 620; i++) { const s = r(); disc(g, r() * W, r() * H, 0.6 + s * s * 2.4, `rgba(255,255,255,${0.25 + r() * 0.6})`); }
  }],
  train: ['Night train', (g, r) => {
    wash(g, 0, 340, ['#071226', '#12305a', '#2f6584', '#7fa3a3']); stars(g, r, 220, 230); const mx = 90 + r() * 620; glow(g, mx, 78, 170, '#e9f4ff', 0.5); g.fillStyle = '#f2f7f6'; g.beginPath(); g.arc(mx, 78, 30, 0.5, 5.2); g.quadraticCurveTo(mx - 16, 72, mx + 30 * Math.cos(0.5), 78 + 30 * Math.sin(0.5)); g.fill();
    const peaks = []; for (let x = 0; x <= W; x += 50) peaks.push([x, 180 + r() * 90 - (x % 100 ? 0 : 50)]); shape(g, '#2b4f6e', [[0, H], ...peaks, [W, H]]); for (const [x, y] of peaks) if (!(x % 100)) shape(g, '#cfe0e6', [[x, y], [x - 13, y + 22], [x - 4, y + 17], [x + 3, y + 25], [x + 14, y + 20]]); hills(g, r, '#173a52', 330, 70, 1);
    g.fillStyle = '#0b1c2b'; g.fillRect(0, 276, W, 13); for (let x = -10; x < W; x += 84) { g.fillRect(x, 286, 16, 164); g.beginPath(); g.moveTo(x + 16, 289); g.lineTo(x + 84, 289); g.lineTo(x + 84, 326); g.arc(x + 50, 326, 34, 0, Math.PI, true); g.closePath(); g.fill(); }
    const front = 610 + r() * 90; for (let i = 0; i < 6; i++) { const x = front - 110 - i * 114; g.fillStyle = i % 2 ? '#5a1f22' : '#6b2427'; g.fillRect(x, 238, 110, 32); g.fillStyle = '#c79a4c'; g.fillRect(x, 262, 110, 2); g.fillStyle = '#231417'; g.fillRect(x, 232, 110, 7); for (let k = 0; k < 6; k++) { const wx = x + 8 + k * 17; glow(g, wx + 5, 250, 16, '#ffd27a', 0.5); g.fillStyle = r() < 0.86 ? '#ffe3a1' : '#3b2a24'; g.fillRect(wx, 245, 11, 12); } for (const a of [18, 34, 78, 94]) disc(g, x + a, 272, 5, '#0a0d14'); }
    g.fillStyle = '#10151d'; g.fillRect(front, 234, 84, 36); g.fillRect(front, 220, 30, 18); g.fillRect(front + 60, 216, 10, 20); shape(g, '#10151d', [[front + 84, 270], [front + 100, 274], [front + 84, 246]]); for (const a of [14, 34, 54, 74]) disc(g, front + a, 271, 8, '#05070b'); g.fillStyle = '#ffc55e'; g.fillRect(front + 8, 225, 12, 8);
    const beam = g.createLinearGradient(front + 86, 0, W, 0); beam.addColorStop(0, 'rgba(255,236,180,.75)'); beam.addColorStop(1, 'rgba(255,236,180,.04)'); shape(g, beam, [[front + 86, 250], [W, 214], [W, 296], [front + 86, 256]]);
    for (let i = 0; i < 26; i++) { const k = i / 26; disc(g, front + 62 - i * 17 + r() * 14, 206 - 34 * Math.sqrt(k) - r() * 16, 8 + k * 22 + r() * 6, `rgba(214,226,232,${0.26 * (1 - k)})`); } glow(g, 400, H, 420, '#a9c7c9', 0.22);
  }],
};

export const newSeed = () => Math.floor(Math.random() * 2 ** 32);
const load = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
/* Gives the pixels of a cover. We never read them back from the canvas later,
   because some browsers (Brave) change such pixels a little to stop tracking. */
export async function paintCover({ scene, jpeg, seed, w, h }) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true });
  if (scene) { g.scale(w / W, h / H); SCENES[scene][1](g, dice(seed)); } else g.drawImage(await load(`data:image/jpeg;base64,${jpeg}`), 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data, r = dice(seed ^ 0x5eed);
  for (let i = 0; i < d.length; i += 4) { const all = (r() + r() + r() - 1.5) * 3.4; for (let c = 0; c < 3; c++) d[i + c] = Math.max(3, Math.min(252, d[i + c])) + all + (r() + r() - 1) * 3; d[i + 3] = 255; }
  return im;
}
// Makes a smaller JPEG from a file or a canvas, below the given number of bytes.
export async function toJpeg(source, bytes, sides, back = '#fff') {
  let im = source; if (source instanceof Blob) { const url = URL.createObjectURL(source); try { im = await load(url); } catch { throw new Error('This file is not a picture that the browser can open.'); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); } }
  for (const side of sides) { const k = Math.min(1, side / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k)); const g = cv.getContext('2d'); g.fillStyle = back; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height); for (const q of [0.82, 0.7, 0.55, 0.4]) { const b64 = cv.toDataURL('image/jpeg', q).split(',')[1]; if (b64.length * 0.75 < bytes) return { b64, w: cv.width, h: cv.height }; } }
  throw new Error('This picture could not be made small enough.');
}
export async function coverFromFile(file) { const { b64, w, h } = await toJpeg(file, 40000, [860, 760, 660]); if (w < 240 || h < 240 || w * h < 130000) throw new Error('This picture is too small. Use one with at least 480 x 300 pixels.'); let k = 1; if (w * h > 415000) k = Math.sqrt(415000 / (w * h)); return { jpeg: b64, seed: newSeed(), w: Math.floor(w * k), h: Math.floor(h * k) }; }
