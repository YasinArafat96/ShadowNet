// Moves a big picture inside a small window, like an online map: drag, throw,
// mouse wheel, two-finger pinch, double click, arrow keys and buttons.
// x and y are the point in the middle of the window, in percent of the picture.
import { isStill } from './motion.js';
import { useCallback, useEffect, useRef } from 'react';

const MIN = 1, MAX = 3.2;

export default function useCamera(view, plane) {
  const cam = useRef({ x: 50, y: 50, z: 1.35 }), glide = useRef(0), dragged = useRef(false);

  const show = useCallback((next, fly = false) => {
    const v = view.current, p = plane.current; if (!v || !p) return;
    const z = Math.min(MAX, Math.max(MIN, next.z)), hx = Math.min(50, (v.clientWidth / (p.offsetWidth * z)) * 50), hy = Math.min(50, (v.clientHeight / (p.offsetHeight * z)) * 50);
    const c = (cam.current = { x: Math.min(100 - hx, Math.max(hx, next.x)), y: Math.min(100 - hy, Math.max(hy, next.y)), z }); // never past the edge
    p.classList.toggle('fly', fly);
    p.style.setProperty('--x', c.x); p.style.setProperty('--y', c.y); p.style.setProperty('--z', c.z);
  }, []);
  // Zoom while the point under the cursor stays where it is.
  const zoomAt = useCallback((z, px, py, fly) => {
    const v = view.current.getBoundingClientRect(), p = plane.current, c = cam.current, dx = (px - v.left - v.width / 2) / p.offsetWidth * 100, dy = (py - v.top - v.height / 2) / p.offsetHeight * 100; z = Math.min(MAX, Math.max(MIN, z));
    show({ x: c.x + dx / c.z - dx / z, y: c.y + dy / c.z - dy / z, z }, fly);
  }, [show]);
  const step = useCallback((k) => { const v = view.current.getBoundingClientRect(); cancelAnimationFrame(glide.current); zoomAt(cam.current.z * k, v.left + v.width / 2, v.top + v.height / 2, true); }, [zoomAt]);
  const flyTo = useCallback((x, y, z = Math.max(1.8, cam.current.z)) => { cancelAnimationFrame(glide.current); show({ x, y, z }, true); }, [show]);

  useEffect(() => {
    const v = view.current, touch = new Map(); let gap = 0, speed = [0, 0], last = 0, far = 0;
    const by = (dx, dy) => { const p = plane.current, c = cam.current; show({ x: c.x - (dx / (p.offsetWidth * c.z)) * 100, y: c.y - (dy / (p.offsetHeight * c.z)) * 100, z: c.z }); };
    const pair = () => { const [a, b] = [...touch.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
    const down = (e) => { if (e.button) return; if (e.target.closest('.zoom')) return; cancelAnimationFrame(glide.current); touch.set(e.pointerId, [e.clientX, e.clientY]); if (touch.size === 1) { far = 0; dragged.current = false; speed = [0, 0]; } else if (touch.size === 2) gap = pair().d; };
    const move = (e) => {
      const from = touch.get(e.pointerId); if (!from) return;
      const dx = e.clientX - from[0], dy = e.clientY - from[1]; touch.set(e.pointerId, [e.clientX, e.clientY]);
      far += Math.abs(dx) + Math.abs(dy); if (far > 7) { dragged.current = true; v.classList.add('moving'); }
      if (touch.size === 2) { const p = pair(); by(dx / 2, dy / 2); zoomAt(cam.current.z * (p.d / (gap || p.d)), p.x, p.y); gap = p.d; return; }
      if (!dragged.current) return;
      by(dx, dy); const t = Math.max(1, e.timeStamp - last); last = e.timeStamp; speed = [speed[0] * 0.6 + (dx / t) * 0.4, speed[1] * 0.6 + (dy / t) * 0.4];
    };
    const up = (e) => {
      if (!touch.delete(e.pointerId) || touch.size) return; v.classList.remove('moving');
      if (!dragged.current || e.timeStamp - last > 70 || isStill()) return;
      let t0 = performance.now(); const slide = (t) => { const dt = Math.min(40, t - t0); t0 = t; by(speed[0] * dt, speed[1] * dt); const k = Math.exp(-dt / 190); speed = [speed[0] * k, speed[1] * k]; if (Math.hypot(...speed) > 0.02) glide.current = requestAnimationFrame(slide); }; glide.current = requestAnimationFrame(slide); // the map keeps sliding a little
    };
    const wheel = (e) => { e.preventDefault(); cancelAnimationFrame(glide.current); zoomAt(cam.current.z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), e.clientX, e.clientY); };
    const twice = (e) => { if (!e.target.closest('button')) zoomAt(cam.current.z * 1.6, e.clientX, e.clientY, true); };
    // A drag that ends on a mission or on the map must not count as a click.
    const click = (e) => { if (dragged.current) { e.stopPropagation(); e.preventDefault(); dragged.current = false; } };
    const key = (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], c = cam.current; if (m) { e.preventDefault(); show({ x: c.x + (m[0] * 12) / c.z, y: c.y + (m[1] * 16) / c.z, z: c.z }, true); } else if (e.key === '+' || e.key === '=') step(1.4); else if (e.key === '-') step(1 / 1.4); };
    v.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    v.addEventListener('wheel', wheel, { passive: false }); v.addEventListener('dblclick', twice); v.addEventListener('click', click, true); addEventListener('keydown', key);
    const ro = new ResizeObserver(() => show(cam.current)); ro.observe(v); show(cam.current);
    return () => { cancelAnimationFrame(glide.current); ro.disconnect(); v.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); v.removeEventListener('wheel', wheel); v.removeEventListener('dblclick', twice); v.removeEventListener('click', click, true); removeEventListener('keydown', key); };
  }, [show, step, zoomAt]);
  return { flyTo, step };
}
