// EXTRA 2: one moving picture for each attack, drawn like an old green screen.
// p runs from 0 to 1. "held" means that the attack fails. r is the real result.
const MINT = '#8ff0d0', DIM = '#8ff0d055', BRASS = '#ffc766', RED = '#ff6a5e', INK = '#e9fff7', TAU = Math.PI * 2;
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, seg = (p, a, b) => ease((p - a) / (b - a)), rand = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
const say = (g, text, x, y, size = 20, color = INK, align = 'center', font = '"Saira Extra Condensed","Arial Narrow",sans-serif', weight = 600) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, x, y); };
const code = (g, text, x, y, size, color, align = 'center') => say(g, text, x, y, size, color, align, '"IBM Plex Mono",Consolas,monospace', 500);
const line = (g, x1, y1, x2, y2, color = MINT, w = 2) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
export const short = (v, keep = 16) => { const s = String(v); return s.length > keep + 8 ? `${s.slice(0, keep)}…${s.slice(-5)}` : s; };

const ART = {
  // The big square a² loses the small square b². The rest is cut and becomes p x q.
  fermat(g, W, H, { p, t, held }) {
    const S = 268, x = 150, y = 58, find = held ? 0 : seg(p, 0.1, 0.55), B = held ? 118 + 60 * Math.sin(t * 2.3) + 24 * Math.sin(t * 7) : 28 + 72 * find + (1 - find) * 34 * Math.sin(t * 9), cut = held ? 0 : seg(p, 0.62, 0.92);
    g.fillStyle = '#8ff0d022'; g.strokeStyle = MINT; g.lineWidth = 2.5;
    // left block stays, the strip under b² turns and moves to the bottom
    g.fillRect(x, y, S - B, S); g.strokeRect(x, y, S - B, S);
    g.save(); const sx = x + S - B, sy = y + B, L = S - B; g.translate(sx + (B / 2) + cut * (-(S - B / 2) + (S - B) / 2 ), sy + L / 2 + cut * (S - B - L / 2 + B / 2)); g.rotate((cut * Math.PI) / 2); g.fillStyle = '#ffc76633'; g.strokeStyle = BRASS; g.fillRect(-B / 2, -L / 2, B, L); g.strokeRect(-B / 2, -L / 2, B, L); g.restore();
    if (cut < 0.1) { g.setLineDash([7, 6]); g.strokeStyle = held ? RED : INK; g.strokeRect(x + S - B, y, B, B); g.setLineDash([]); say(g, 'b²', x + S - B / 2, y + B / 2, 26, held ? RED : INK); say(g, 'a', x + S / 2, y + S + 24, 26, MINT); }
    else { say(g, 'p = a − b', x + (S - B) / 2, y + S + B + 22, 25, BRASS); g.save(); g.translate(x - 26, y + (S + B) / 2); g.rotate(-Math.PI / 2); say(g, 'q = a + b', 0, 0, 25, BRASS); g.restore(); }
    const X = 690; say(g, held ? 'The squares never fit' : cut > 0.1 ? 'n is a rectangle p × q' : 'n = a² − b²', X, 120, 38, held ? RED : INK); line(g, 520, 270, 880, 270, DIM, 2); dot(g, X, 270, 5, INK); say(g, '√n', X, 300, 24, INK);
    const far = held ? 170 : 34 + 0 * find; for (const [s, n] of [[-1, 'p'], [1, 'q']]) { if (held && Math.sin(t * 3) > 0) say(g, '?', X + s * far, 236, 34, RED); else if (!held && p > 0.55) { dot(g, X + s * far, 270, 9, BRASS); say(g, n, X + s * far, 238, 30, BRASS); } }
    const walk = held ? (t * 40) % 60 : 34 * find; dot(g, X + walk, 270, 6, MINT); say(g, held ? 'the primes are very far from √n' : 'the primes are close to √n', X, 344, 23, held ? RED : MINT);
  },
  // The fractions jump above and below the true value and come closer.
  wiener(g, W, H, { p, t, held, r }) {
    const mid = 230, list = r?.path ?? [], n = held ? 5 : 11; line(g, 60, mid, 900, mid, BRASS, 2); say(g, 'e / n', 880, mid - 22, 24, BRASS); say(g, held ? 'The fraction ends without a key' : 'Fractions come closer and closer to e / n', 480, 52, 34, held ? RED : INK);
    let last; for (let i = 0; i < n; i++) { const a = seg(p, i / (n + 1.5), (i + 1) / (n + 1.5)); if (!a) break; const x = 100 + i * (held ? 150 : 72), y = mid + (i % 2 ? -1 : 1) * 150 * 0.7 ** i; if (last) line(g, last[0], last[1], last[0] + (x - last[0]) * a, last[1] + (y - last[1]) * a, DIM, 2); const end = !held && i === n - 1; dot(g, x, y, end ? 11 + 3 * Math.sin(t * 6) : 6, held ? RED : end ? BRASS : MINT); if (i < 5) code(g, short(list[i + 1] ?? list[i] ?? (held ? '?' : ''), 9), x, y + (i % 2 ? -20 : 22), 14, INK); last = [x, y]; }
    if (!held && p > 0.9) { say(g, 'k / d', 100 + 10 * 72, mid + 48, 32, BRASS); say(g, 'The bottom number is the private key d', 480, 400, 28, BRASS); } if (held && p > 0.5) say(g, 'Our d is about 2048 bits long. It is not here.', 480, 420, 27, RED);
  },
  // A walk with a tail and a loop has the shape of the Greek letter rho.
  rho(g, W, H, { p, t, held, r }) {
    const cx = 420, cy = 190, R = 118, pts = []; for (let i = 0; i < 9; i++) pts.push([cx - R * 0.98 - 8 + (i - 9) * 4 + 6, cy + 24 + (9 - i) * 26]); for (let i = 0; i < 15; i++) { const a = Math.PI - 0.2 + (i / 15) * TAU; pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); }
    const at = (s) => { const i = Math.floor(s), f = s - i, k = (j) => pts[j < 24 ? j : 9 + ((j - 9) % 15)]; const [a, b] = k(i), [c, d] = k(i + 1); return [a + (c - a) * f, b + (d - b) * f]; };
    if (held) { g.strokeStyle = MINT; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 260; i++) { const a = i * 0.021 + t * 0.12, x = 480 + (i * 1.75 - 220) + 60 * Math.sin(a * 7 + i * 0.05), y = 250 + 120 * Math.sin(a * 3.1 + rand(Math.floor(i / 20)) * 2); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); say(g, 'The walk never comes back', 480, 56, 38, RED); say(g, 'It would need about 2⁵¹² steps before it meets itself', 480, 440, 26, RED); return; }
    const slow = p < 0.86 ? (p / 0.86) * 24 : 24, fast = slow * 2, seen = Math.min(24, fast + 1); g.strokeStyle = DIM; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= Math.min(24, Math.floor(fast) + 1); i++) { const [x, y] = i < 24 ? pts[i] : pts[9]; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    for (let i = 0; i < Math.floor(seen); i++) { dot(g, ...pts[i], 5, MINT); if (r?.walk && i % 3 === 0) { const [x, y] = pts[i], out = i < 9 ? -1 : Math.sign(x - cx) || 1; code(g, short(r.walk[i], 9), x + out * 14, y, 13, '#c9fbe9', out < 0 ? 'right' : 'left'); } }
    const a = at(slow), b = at(fast), met = p >= 0.86; dot(g, ...a, 11, BRASS); dot(g, ...b, 11, INK); if (met) { g.strokeStyle = BRASS; g.lineWidth = 3; g.beginPath(); g.arc(...a, 20 + ((t * 40) % 50), 0, TAU); g.stroke(); }
    say(g, met ? 'They meet!' : 'Slow and fast walkers', 760, 120, 38, met ? BRASS : INK); dot(g, 640, 176, 8, BRASS); say(g, 'one step at a time', 660, 176, 23, INK, 'left'); dot(g, 640, 210, 8, INK); say(g, 'two steps at a time', 660, 210, 23, INK, 'left'); if (met) { say(g, 'Their difference shares', 760, 290, 26, BRASS); say(g, 'the factor p with n', 760, 320, 26, BRASS); }
  },
  babyGiant(g, W, H, { p, t, held, r }) {
    const y = 270, x0 = 70, x1 = 890, find = r?.at ?? 0.7; line(g, x0, y, x1, y, DIM, 3); say(g, held ? 'The road is too long' : 'Two walks along the same road', 480, 60, 38, held ? RED : INK); const baby = seg(p, 0, 0.42), n = Math.floor(baby * 30); for (let i = 0; i < n; i++) dot(g, x0 + 6 + i * 5.4, y, 3.4, MINT); say(g, 'baby steps, saved in a table', x0, y + 40, 23, MINT, 'left');
    const from = held ? x1 : x0 + 270 + find * 520, hops = held ? 60 : Math.max(2, Math.round((from - x0 - 90) / 105)), go = seg(p, 0.42, 0.9) * hops, end = held ? x1 - 180 : x0 + 88, hop = (from - end) / hops; if (p > 0.4) { say(g, 'y', from + 18, y + 26, 28, BRASS); dot(g, from, y, 7, BRASS); for (let i = 0; i < Math.min(hops, go); i++) { const f = Math.min(1, go - i), a = from - i * hop; g.strokeStyle = BRASS; g.lineWidth = 2.5; g.beginPath(); g.ellipse(a - hop / 2, y, hop / 2, held ? 14 : 74, 0, 0, -Math.PI * f, true); g.stroke(); } }
    if (held) { say(g, 'After all this time the giant has hardly moved', 480, 400, 27, RED); line(g, 500, y - 60, 480, y - 20, RED, 3); line(g, 480, y - 60, 500, y - 20, RED, 3); } else if (p > 0.9) { g.strokeStyle = BRASS; g.lineWidth = 3; g.beginPath(); g.arc(end, y, 16 + ((t * 34) % 40), 0, TAU); g.stroke(); say(g, 'Meeting point: the private key x is known', 480, 400, 28, BRASS); } else say(g, 'giant steps', from, y - 100, 23, BRASS);
  },
  nonce(g, W, H, { p, t, held }) {
    line(g, 110, 410, 620, 410, DIM); line(g, 110, 410, 110, 70, DIM); say(g, 'nonce k', 590, 434, 22, MINT); say(g, 'key d', 82, 62, 22, MINT); const a = seg(p, 0.05, 0.4), b = seg(p, 0.35, 0.7), hx = 330, hy = 230; line(g, 130, 370, 130 + 430 * a, 370 - 301 * a, MINT, 3);
    if (held) { for (let i = -2; i <= 2; i++) line(g, 130, 100 + i * 34 + 10 * Math.sin(t * 2 + i), 130 + 440 * b, 100 + i * 34 + 235 * b + 10 * Math.sin(t * 2 + i), '#ff6a5e66', 2); } else line(g, 130, 90, 130 + 430 * b, 90 + 301 * b, BRASS, 3);
    if (a > 0.8) say(g, 'signature 1', 566, held ? 60 : 88, 23, MINT); if (b > 0.8) say(g, 'signature 2', 566, held ? 380 : 376, 23, held ? RED : BRASS); if (!held && p > 0.7) { dot(g, hx, hy, 9, INK); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(hx, hy, 14 + ((t * 30) % 34), 0, TAU); g.stroke(); }
    say(g, held ? 'Two different nonces' : p > 0.7 ? 'One crossing point' : 'Two lines', 748, 170, 38, held ? RED : INK); say(g, held ? 'The second line can be anywhere,' : 'Same nonce, so two lines', 748, 222, 24, INK); say(g, held ? 'so no crossing point is the key' : 'cross in exactly one place', 748, 250, 24, INK);
  },
  // 10,000 little lamps, one for each code
  padding(g, W, H, { p, held, r, t }) {
    const S = 3.7, x = 80, y = 46, hit = r?.at ?? 4710, upto = held ? p * 10000 : Math.min(hit, (p / 0.85) * hit); g.fillStyle = '#8ff0d01c'; g.fillRect(x, y, S * 100, S * 100); g.fillStyle = held ? '#ff6a5e70' : '#8ff0d088'; for (let i = 0; i < upto; i++) if (rand(i) > 0.35) g.fillRect(x + (i % 100) * S, y + Math.floor(i / 100) * S, S - 0.9, S - 0.9); const cy = y + Math.floor(upto / 100) * S; g.fillStyle = '#fff'; if (p < 1 || held) g.fillRect(x, cy, S * 100, 2);
    if (!held && p > 0.85) { const a = x + (hit % 100) * S, b = y + Math.floor(hit / 100) * S; g.strokeStyle = BRASS; g.lineWidth = 3; g.beginPath(); g.arc(a, b, 8 + ((t * 40) % 46), 0, TAU); g.stroke(); dot(g, a, b, 7, BRASS); }
    say(g, 'All codes from 0000 to 9999', 700, 90, 34, INK); code(g, String(Math.min(9999, Math.floor(upto))).padStart(4, '0'), 700, 190, 86, held ? RED : BRASS); say(g, held ? 'encrypted, compared, different' : p > 0.85 ? 'same ciphertext: this is the code' : 'encrypted and compared', 700, 272, 27, held ? RED : p > 0.85 ? BRASS : MINT); if (held && p > 0.6) say(g, 'A random seed changes every ciphertext', 700, 330, 25, INK);
  },
  hastad(g, W, H, { p, t, held }) {
    const join = seg(p, 0.1, 0.55), shrink = held ? 0 : seg(p, 0.66, 0.92), s = 96 * (1 - shrink * 0.62), cx = 480, cy = 250, wob = held && p > 0.55 ? 1 : 0, faces = [[MINT, [[0, 0], [-0.87, -0.5], [-0.87, 0.5], [0, 1]], -330, 40], [BRASS, [[0, 0], [0.87, -0.5], [0.87, 0.5], [0, 1]], 330, 40], ['#9cc7ff', [[0, 0], [-0.87, -0.5], [0, -1], [0.87, -0.5]], 0, -250]];
    faces.forEach(([c, pts, dx, dy], i) => { const k = 1 - join, w = wob * 26, ox = dx * k + w * Math.sin(t * 2 + i * 2.1) + (wob ? [-22, 22, 0][i] : 0), oy = dy * k + w * Math.cos(t * 1.7 + i * 2) + (wob ? [10, 10, -24][i] : 0); g.save(); g.translate(cx + ox, cy + oy); g.rotate(k * (i - 1) * 0.5 + wob * 0.22 * (i - 1)); g.beginPath(); pts.forEach(([a, b], j) => (j ? g.lineTo(a * s, b * s) : g.moveTo(a * s, b * s))); g.closePath(); g.fillStyle = c + '3d'; g.fill(); g.strokeStyle = held && p > 0.55 ? RED : c; g.lineWidth = 3; g.stroke(); g.restore(); if (k > 0.3) say(g, `copy ${i + 1}`, cx + ox, cy + oy + (i === 2 ? -112 : 128), 24, c); });
    say(g, held && p > 0.55 ? 'The pieces do not fit' : p < 0.55 ? 'Three copies of one message' : p < 0.7 ? 'Together they make m³' : 'The cube root is the message', 480, 38, 36, held && p > 0.55 ? RED : INK); if (!held && p > 0.92) { say(g, 'm', 480, 262, 44, BRASS); }
  },
  password(g, W, H, { p, t, held, r, live }) {
    g.save(); g.beginPath(); g.rect(50, 30, 500, 420); g.clip(); const speed = held ? 0.7 : 9, off = (t * speed) % 1, base = Math.floor(t * speed), W2 = ['dragon', 'shadow', 'falcon', 'raven', 'master', 'monkey', 'sunshine', 'cricket', 'tiger', 'agent', 'london', 'dhaka', 'summer', 'coffee', 'golden', 'thunder']; for (let i = -1; i < 11; i++) { const k = base - i, text = W2[((k * 7) % 16 + 16) % 16] + Math.abs((k * 37) % 1000), y = 60 + (i + off) * 40; code(g, text, 80, y, 23, i === 4 ? INK : '#8ff0d077', 'left'); code(g, i === 4 && held ? 'hashing 12,000 times…' : 'no', 520, y, 19, held ? '#ffc76688' : '#8ff0d055', 'right'); } g.restore();
    if (!held && p > 0.86) { g.fillStyle = '#0a2a26f2'; g.fillRect(50, 186, 500, 78); g.strokeStyle = BRASS; g.lineWidth = 3; g.strokeRect(50, 186, 500, 78); code(g, r?.secret ?? '', 300, 226, 36, BRASS); }
    say(g, held ? 'Slow on purpose' : 'Plain, fast hash', 760, 130, 40, held ? RED : INK); const rate = r?.rate ?? live; if (rate) { say(g, rate < 100 ? rate.toFixed(1) : Math.round(rate).toLocaleString(), 760, 220, 76, held ? RED : BRASS); say(g, 'guesses each second', 760, 278, 26, INK); } say(g, held ? 'Every guess costs 12,000 rounds' : 'The enemy tries a long list of words', 760, 330, 24, MINT);
  },
  timing(g, W, H, { p, t, held, r }) {
    const bars = r?.bars ?? [], n = Math.max(1, bars.length), at = Math.min(n - 1, Math.floor(p * n * 0.999)), f = Math.min(1, (p * n - at) * 1.6), b = bars[at]; const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'; say(g, held ? 'Every letter takes the same time' : 'The right letter takes a little longer', 480, 46, 36, held ? RED : INK);
    const top = b ? Math.max(...b.time) : 1, low = b ? Math.min(...b.time) : 0; for (let i = 0; i < 36; i++) { const x = 66 + i * 23.2, v = b ? (held ? 0.62 + (b.time[i] - low) * 0.12 : 0.34 + ((b.time[i] - low) / Math.max(0.6, top - low)) * 0.6) : 0.4, h = 230 * v * Math.min(1, f * 1.4), hot = !held && b && i === b.pick && f > 0.7; g.fillStyle = hot ? BRASS : held ? '#ff6a5e99' : '#8ff0d088'; g.fillRect(x, 330 - h, 17, h); code(g, chars[i], x + 8.5, 348, 15, hot ? BRASS : INK); }
    for (let i = 0; i < n; i++) { const x = 480 + (i - (n - 1) / 2) * 62; g.strokeStyle = i === at ? INK : DIM; g.lineWidth = 2; g.strokeRect(x - 25, 384, 50, 58); const show = i < at || p >= 1; if (show) code(g, held ? '?' : chars[bars[i]?.pick] ?? '', x, 414, 36, held ? RED : BRASS); }
  },
};

export function drawAttack(cv, id, state) {
  const k = Math.min(2, devicePixelRatio || 1), W = 960, H = 480, w = Math.round(cv.clientWidth * k); if (!w) return; if (cv.width !== w) { cv.width = w; cv.height = Math.round((w * H) / W); } const g = cv.getContext('2d'); g.setTransform(w / W, 0, 0, w / W, 0, 0); g.fillStyle = '#031512'; g.fillRect(0, 0, W, H); g.strokeStyle = '#8ff0d00f'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= W; x += 40) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y <= H; y += 40) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
  g.lineCap = 'round'; ART[id](g, W, H, state);
}
