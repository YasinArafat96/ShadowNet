// The moving pictures of the darkroom: letters that fall into a photo, a photo
// that appears in the tray, and a photo that burns. All drawn on a canvas.
import { isStill } from './motion.js';
import { key } from './sound.js';

const ease = (t) => t * t * (3 - 2 * t);
export const toCanvas = (im) => { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; cv.getContext('2d').putImageData(im, 0, 0); return cv; };
function run(ms, step) {
  return new Promise((done) => { if (isStill()) { step(1); return done(); } let t0; const f = (now) => { t0 ??= now; const t = Math.min(1, (now - t0) / ms); step(t); t < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); setTimeout(() => done(), ms + 2500); });
}
// Soft random clouds between 0 and 1, used as a mask.
function clouds(w, h) {
  const grid = Array.from({ length: 1600 }, Math.random), at = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), q = (a, b) => grid[(b % 40) * 40 + (a % 40)]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  return Float32Array.from({ length: w * h }, (_, k) => { const x = k % w, y = Math.floor(k / w); return 0.6 * at(x / 30, y / 30) + 0.28 * at(x / 11, y / 11) + 0.12 * at(x / 4, y / 4); });
}

/* HIDING: the message stands over the picture, breaks into bits, and every bit
   falls to a place that really carries one. "spots" are true positions. */
export async function fall(over, { text, image, spots, w }) {
  const k = 2, W = (over.width = over.clientWidth * k), H = (over.height = over.clientHeight * k), g = over.getContext('2d'), pad = document.createElement('canvas'), q = pad.getContext('2d', { willReadFrequently: true }); pad.width = W; pad.height = H;
  const from = [];
  if (image) { const s = Math.min((W * 0.5) / image.width, (H * 0.7) / image.height); q.drawImage(image, (W - image.width * s) / 2, (H - image.height * s) / 2, image.width * s, image.height * s); }
  else { let size = H * 0.17, lines; const words = (text.length > 90 ? text.slice(0, 88) + '…' : text).split(/\s+/); for (;; size *= 0.92) { q.font = `600 ${size}px "Saira Extra Condensed","Arial Narrow",sans-serif`; lines = []; let l = ''; for (const x of words) { if (l && q.measureText(l + ' ' + x).width > W * 0.84) { lines.push(l); l = x; } else l = l ? l + ' ' + x : x; } lines.push(l); if ((lines.length * size * 1.1 < H * 0.8 && lines.every((x) => q.measureText(x).width < W * 0.9)) || size < 16) break; } q.fillStyle = '#ffe6b0'; q.textAlign = 'center'; q.textBaseline = 'middle'; lines.forEach((x, i) => q.fillText(x, W / 2, H / 2 + (i - (lines.length - 1) / 2) * size * 1.1)); }
  const px = q.getImageData(0, 0, W, H).data, step = 7; for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) { const p = (y * W + x) * 4; if (px[p + 3] > 110) from.push([x, y, image ? `rgb(${px[p]},${px[p + 1]},${px[p + 2]})` : '#ffd98a']); }
  from.sort(() => Math.random() - 0.5); const scale = W / w, bits = from.slice(0, 2200).map(([x, y, c]) => { const [sx, sy, bit] = spots[Math.floor(Math.random() * spots.length)]; return { x, y, c, tx: sx * scale, ty: sy * scale, bit, wait: 0.1 + (x / W) * 0.28 + Math.random() * 0.12, bend: (Math.random() - 0.5) * W * 0.25 }; });
  let ticks = 0;
  await run(3600, (t) => {
    g.clearRect(0, 0, W, H); const dark = Math.min(1, t * 9) * (1 - ease(Math.max(0, (t - 0.8) / 0.2))); g.fillStyle = `rgba(8,2,2,${0.62 * dark})`; g.fillRect(0, 0, W, H);
    if (t < 0.17) { g.globalAlpha = Math.min(1, t * 12) * (1 - Math.max(0, (t - 0.12) / 0.05)); g.drawImage(pad, 0, 0); g.globalAlpha = 1; }
    if (Math.floor(t * 14) > ticks && t > 0.2 && t < 0.85) { ticks = Math.floor(t * 14); key(); }
    g.font = '600 17px "IBM Plex Mono",Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const b of bits) { const p = Math.max(0, Math.min(1, (t - b.wait) / 0.42)), e = p * p * (2 - p), x = b.x + (b.tx - b.x) * e + Math.sin(p * Math.PI) * b.bend, y = b.y + (b.ty - b.y) * e - Math.sin(p * Math.PI) * H * 0.1; if (t < 0.12) continue; if (p === 0) { g.fillStyle = b.c; g.fillRect(x - 3, y - 3, 6, 6); } else if (p < 1) { g.fillStyle = b.c; g.globalAlpha = 1 - e * 0.35; g.fillText(b.bit, x, y); g.globalAlpha = 1; } else { const a = 1 - Math.min(1, (t - b.wait - 0.42) / 0.16); if (a > 0) { g.fillStyle = `rgba(255,236,180,${a})`; g.beginPath(); g.arc(b.tx, b.ty, 2 + 9 * (1 - a), 0, 7); g.fill(); } } }
  });
  g.clearRect(0, 0, W, H);
}

/* DEVELOPING: the picture comes out of white paper, cloud by cloud. */
export async function appear(cv, im, ms = 3200) {
  const w = (cv.width = im.width), h = (cv.height = im.height), g = cv.getContext('2d'), src = toCanvas(im), mw = 160, mh = Math.max(20, Math.round((160 * h) / w)), noise = clouds(mw, mh), mask = document.createElement('canvas'), m = mask.getContext('2d'), a = m.createImageData((mask.width = mw), (mask.height = mh));
  const layer = document.createElement('canvas'), l = layer.getContext('2d'); layer.width = w; layer.height = h;
  await run(ms, (t) => {
    if (t === 1) return g.putImageData(im, 0, 0);
    for (let i = 0; i < noise.length; i++) a.data[i * 4 + 3] = 255 * ease(Math.max(0, Math.min(1, (t * 1.5 - noise[i]) / 0.5))); m.putImageData(a, 0, 0);
    l.globalCompositeOperation = 'copy'; l.filter = `contrast(${0.4 + 0.6 * t}) sepia(${1 - t})`; l.drawImage(src, 0, 0); l.filter = 'none'; l.globalCompositeOperation = 'destination-in'; l.drawImage(mask, 0, 0, w, h);
    g.fillStyle = '#efe7d6'; g.fillRect(0, 0, w, h); g.drawImage(layer, 0, 0);
  });
}

/* BURNING: the photo curls up from the bottom, glows at the edge and turns to ash. */
export async function burnPhoto(cv, im) {
  const w = im.width, h = im.height, mw = 200, mh = Math.max(20, Math.round((200 * h) / w)), noise = clouds(mw, mh), src = toCanvas(im), layer = document.createElement('canvas'), l = layer.getContext('2d'), mask = document.createElement('canvas'), m = mask.getContext('2d'), fire = document.createElement('canvas'), f = fire.getContext('2d');
  layer.width = w; layer.height = h; for (const c of [mask, fire]) { c.width = mw; c.height = mh; } const a = m.createImageData(mw, mh), e = f.createImageData(mw, mh); cv.width = w; cv.height = h; const g = cv.getContext('2d'), heat = noise.map((n, i) => 0.42 * n + 0.75 * (1 - Math.floor(i / mw) / mh) + 0.12 * Math.abs((i % mw) / mw - 0.5)), ash = [];
  await run(4200, (t) => {
    const lim = t * 1.42 - 0.02; let hot = 0;
    for (let i = 0; i < heat.length; i++) { const d = heat[i] - lim, p = i * 4; a.data[p + 3] = d < 0 ? 0 : 255; const edge = d >= -0.03 && d < 0.05, char = d >= 0.05 && d < 0.13; e.data[p] = edge ? 255 : 20; e.data[p + 1] = edge ? 90 + 150 * Math.random() * (1 - Math.abs(d) * 14) : 9; e.data[p + 2] = edge ? 30 : 4; e.data[p + 3] = edge ? 255 : char ? 235 * (1 - (d - 0.05) / 0.08) : 0; if (edge && Math.random() < 0.012 && hot++ < 9) ash.push({ x: ((i % mw) / mw) * w, y: (Math.floor(i / mw) / mh) * h, vx: (Math.random() - 0.5) * 2, vy: -1.4 - Math.random() * 2.6, r: 1 + Math.random() * 3, life: 1 }); }
    m.putImageData(a, 0, 0); f.putImageData(e, 0, 0); l.globalCompositeOperation = 'copy'; l.drawImage(src, 0, 0); l.globalCompositeOperation = 'destination-in'; l.drawImage(mask, 0, 0, w, h); l.globalCompositeOperation = 'source-over'; l.drawImage(fire, 0, 0, w, h);
    g.clearRect(0, 0, w, h); const curl = ease(Math.min(1, t * 1.25)); for (let y = 0; y < h; y += 3) { const k = (y / h) ** 2 * curl, in_ = k * w * 0.11; g.globalAlpha = 1; g.drawImage(layer, 0, y, w, 3, in_ + Math.sin(y / 26 + t * 5) * k * 5, y - k * h * 0.2, w - in_ * 2, 3.6); }
    for (const p of ash) { p.x += p.vx; p.y += p.vy; p.life -= 0.013; if (p.life > 0) { g.fillStyle = p.life > 0.6 ? `rgba(255,${150 + 80 * p.life},70,${p.life})` : `rgba(120,104,98,${p.life})`; g.fillRect(p.x, p.y, p.r, p.r); } }
  });
  g.globalAlpha = 1; g.clearRect(0, 0, w, h);
}
