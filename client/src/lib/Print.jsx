// EXTRA 3: one photo on the workbench, with a magnifying glass, a before/after
// slider and a view that makes the tiny changes visible.
import { useEffect, useRef, useState } from 'react';

const CELLS = 9, SIZE = 252, CELL = SIZE / CELLS;
export default function Print({ image, before, tools, lens, compare, loud, children, frame, label = 'Picture' }) {
  const cv = useRef(), glass = useRef(), box = useRef(), [cut, setCut] = useState(50), [at, setAt] = useState([0.5, 0.45]);
  useEffect(() => {
    if (!image) return; const c = cv.current, g = c.getContext('2d'); c.width = image.width; c.height = image.height; g.putImageData(image, 0, 0);
    if (loud && before) { const o = new ImageData(image.width, image.height); for (let i = 0; i < o.data.length; i += 4) { const hit = image.data[i] !== before.data[i] || image.data[i + 1] !== before.data[i + 1] || image.data[i + 2] !== before.data[i + 2]; for (let k = 0; k < 3; k++) o.data[i + k] = hit ? [255, 206, 110][k] : image.data[i + k] * 0.22; o.data[i + 3] = 255; } g.putImageData(o, 0, 0); }
    if (compare && before) g.putImageData(before, 0, 0, 0, 0, Math.round((image.width * cut) / 100), image.height);
  }, [image, before, compare, loud, cut]);
  useEffect(() => {
    if (!lens || !image) return; const c = glass.current, g = c.getContext('2d'); c.width = c.height = SIZE * 2; g.scale(2, 2);
    const w = image.width, h = image.height, x0 = Math.max(0, Math.min(w - CELLS, Math.round(at[0] * w) - 4)), y0 = Math.max(0, Math.min(h - CELLS, Math.round(at[1] * h) - 4)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 11px "IBM Plex Mono",Consolas,monospace';
    for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) { const p = ((y0 + y) * w + x0 + x) * 4, d = image.data; g.fillStyle = `rgb(${d[p]},${d[p + 1]},${d[p + 2]})`; g.fillRect(x * CELL, y * CELL, CELL - 1, CELL - 1); for (let k = 0; k < 3; k++) { const hit = before && before.data[p + k] !== d[p + k], cx = x * CELL + 5 + k * 9, cy = y * CELL + CELL / 2; if (hit) { g.fillStyle = '#ffce6e'; g.fillRect(cx - 4.5, cy - 8, 9, 16); } g.fillStyle = hit ? '#241300' : d[p] + d[p + 1] + d[p + 2] > 380 ? '#000c' : '#fffc'; g.fillText(d[p + k] & 1, cx, cy + 0.5); } }
  }, [lens, image, before, at]);
  const move = (e) => { if (!lens) return; const r = cv.current.getBoundingClientRect(); setAt([Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]); };
  const keys = (e) => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!lens || !m) return; e.preventDefault(); setAt([Math.max(0, Math.min(1, at[0] + m[0] * 0.02)), Math.max(0, Math.min(1, at[1] + m[1] * 0.03))]); };
  return <div className="print3" ref={frame}>
    <div ref={box} className={`sheet3 ${lens ? 'lensed' : ''}`} onPointerMove={move} onPointerDown={move} onKeyDown={keys} tabIndex={lens ? 0 : undefined} role={lens ? 'application' : undefined} aria-label={lens ? 'Magnifying glass. Move it with the pointer or the arrow keys.' : undefined}>
      <canvas ref={cv} role="img" aria-label={label} />{children}
      {compare && before && <><i className="cutline" style={{ left: `${cut}%` }} /><b className="side-a">Before</b><b className="side-b">After</b></>}
      {lens && image && <div className="lens" style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }}><canvas ref={glass} aria-hidden="true" /></div>}
    </div>
    {compare && before && <label className="cut"><span className="muted">Slide to compare</span><input type="range" min="0" max="100" value={cut} onChange={(e) => setCut(+e.target.value)} /></label>}
    {tools}
  </div>;
}
