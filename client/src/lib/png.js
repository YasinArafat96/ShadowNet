// Reads and writes PNG files without the canvas. A hidden message needs every
// colour value to stay exact, and the canvas of some browsers (Brave) changes
// pixels a little on purpose. PNG only packs the pixels. It hides nothing.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const u32 = (n) => new Uint8Array([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const join = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let a = 0; for (const x of p) { o.set(x, a); a += x.length; } return o; };
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const part = (name, data) => { const body = join(new TextEncoder().encode(name), data); return join(u32(data.length), body, u32(crc(body))); };
const SIGN = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

export async function writePng({ data, width: w, height: h }) {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0, o = 0; y < h; y++) { raw[o++] = 1; for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { const i = (y * w + x) * 4 + c; raw[o++] = data[i] - (x ? data[i - 4] : 0); } }
  return new Blob([join(SIGN, part('IHDR', join(u32(w), u32(h), new Uint8Array([8, 2, 0, 0, 0]))), part('IDAT', await pipe(raw, new CompressionStream('deflate'))), part('IEND', new Uint8Array()))], { type: 'image/png' });
}
// Returns null for kinds of PNG that we do not write ourselves.
export async function readPng(file) {
  const b = new Uint8Array(await file.arrayBuffer()), num = (i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  if (!SIGN.every((v, i) => b[i] === v)) return null;
  const w = num(16), h = num(20), n = { 2: 3, 6: 4 }[b[25]]; if (b[24] !== 8 || !n || b[28] || w * h > 6e6) return null;
  const parts = []; for (let i = 8; i + 8 <= b.length;) { const len = num(i); if (String.fromCharCode(...b.slice(i + 4, i + 8)) === 'IDAT') parts.push(b.slice(i + 8, i + 8 + len)); i += len + 12; }
  const raw = await pipe(join(...parts), new DecompressionStream('deflate')), row = w * n, px = new Uint8Array(row * h), out = new ImageData(w, h);
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)]; for (let x = 0; x < row; x++) { const p = y * row + x, a = x >= n ? px[p - n] : 0, u = y ? px[p - row] : 0, c = x >= n && y ? px[p - row - n] : 0, e = a + u - c, da = Math.abs(e - a), du = Math.abs(e - u), dc = Math.abs(e - c); px[p] = raw[y * (row + 1) + 1 + x] + [0, a, u, (a + u) >> 1, da <= du && da <= dc ? a : du <= dc ? u : c][f]; } }
  for (let i = 0; i < w * h; i++) { for (let c = 0; c < 3; c++) out.data[i * 4 + c] = px[i * n + c]; out.data[i * 4 + 3] = n === 4 ? px[i * 4 + 3] : 255; }
  return out;
}
export async function openPicture(file) {
  const exact = await readPng(file).catch(() => null); if (exact) return exact;
  let im; try { im = await createImageBitmap(file); } catch { throw new Error('This file is not a picture that the browser can open.'); }
  if (im.width * im.height > 6e6) throw new Error('This picture is too large. Pictures made here are smaller.');
  const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, cv.width, cv.height);
}
