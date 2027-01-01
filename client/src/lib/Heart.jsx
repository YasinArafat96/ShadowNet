// The heart monitor. It ALWAYS moves, because the movement is the information.
// It beats faster and redder as time runs out, and goes flat
// when the operative is dark. "kick" makes one strong beat after a check-in.
import { useEffect, useRef } from 'react';

export const TONE = { calm: '#7fe2c4', low: '#f4b63f', red: '#ff5a4c', grace: '#ff5a4c', dark: '#ff5a4c', off: '#5f8a86' };
const BPM = { calm: 58, low: 92, red: 138, grace: 172, dark: 0, off: 0 };
export const stageOf = (s, now) => { if (!s?.armed) return 'off'; if (s.triggeredAt) return 'dark'; const k = (s.dueAt - now) / s.intervalMs; return k <= 0 ? 'grace' : k <= 0.1 ? 'red' : k <= 0.25 ? 'low' : 'calm'; };
const wave = (p) => (p < 0.09 ? 0.11 * Math.sin((p / 0.09) * Math.PI) : p < 0.13 ? 0 : p < 0.155 ? -0.14 * ((p - 0.13) / 0.025) : p < 0.19 ? -0.14 + 1.14 * ((p - 0.155) / 0.035) : p < 0.235 ? 1 - 1.34 * ((p - 0.19) / 0.045) : p < 0.265 ? -0.34 + 0.34 * ((p - 0.235) / 0.03) : p > 0.36 && p < 0.52 ? 0.2 * Math.sin(((p - 0.36) / 0.16) * Math.PI) : 0);

export default function Heart({ stage, kick = 0, grid = true, onBeat, className = 'heart' }) {
  const ref = useRef(), live = useRef({});
  live.current.stage = stage; live.current.onBeat = onBeat;
  if (live.current.kick !== kick) { if (live.current.kick !== undefined) live.current.boost = 1; live.current.kick = kick; }
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'); let raf, last = 0, head = 0, flow = 0, shift = 0, phase = 0.6, seen = true, data = [];
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); io.observe(cv);
    const draw = (now) => {
      raf = requestAnimationFrame(draw); if ((!seen && !grid) || now - last < 24) return;
      const dt = Math.min(80, last ? now - last : 24) / 1000; last = now;
      const u = Math.min(2, devicePixelRatio || 1), W = Math.round(cv.clientWidth * u), H = Math.round(cv.clientHeight * u); if (!W || !H) return;
      const step = 2 * u, n = Math.ceil(W / step); if (cv.width !== W || cv.height !== H || data.length !== n) { cv.width = W; cv.height = H; data = Array.from({ length: n }, (_, i) => 0); head = 0; }
      const { stage: st, boost = 0 } = live.current, color = TONE[st], bpm = BPM[st] * (1 + boost * 0.3);
      // The newest heartbeat enters at the right and the whole line flows left.
      {
        flow += ((grid ? 250 : 95) * u * dt) / step; const cols = Math.floor(flow); flow -= cols;
        for (let i = 0; i < cols; i++) { const before = phase; phase = (phase + ((dt / cols) * bpm) / 60) % 1; if (before < 0.19 && phase >= 0.19) live.current.onBeat?.(st, bpm); // the peak of the beat makes the sound
          const jitter = st === 'grace' ? 0.6 + 0.55 * Math.sin(now / 130) : 1; data[head] = bpm ? wave(phase) * jitter * (1 + boost * 0.35) : (Math.random() - 0.5) * 0.012; head = (head + 1) % n; }
        live.current.boost = Math.max(0, boost - dt * 0.35);
        // The ring and the glow around it pulse with the same beat.
        const hit = bpm ? Math.max(0, 1 - Math.abs(phase - 0.19) * (phase < 0.19 ? 14 : 3.2)) : 0; if (grid) cv.parentElement?.style.setProperty('--beat', hit.toFixed(3));
      }
      g.clearRect(0, 0, W, H);
      if (grid) { g.strokeStyle = color + '1c'; g.lineWidth = u; const s = 26 * u; shift = (shift + 250 * u * dt) % s; g.beginPath(); for (let x = -shift; x < W; x += s) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y < H; y += s) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); }
      const y = (v) => H * 0.6 - v * H * 0.42; g.lineJoin = 'round'; g.strokeStyle = color;
      const at = (k) => (k - flow) * step, parts = 12;
      for (const [w, a] of [[9, 0.13], [2.4, 1]]) { g.lineWidth = w * u * (grid ? 1 : 0.7); for (let q = 0; q < parts; q++) { g.globalAlpha = a * Math.min(1, 0.18 + (q / parts) * 1.1); g.beginPath(); for (let k = Math.floor((q / parts) * (n - 1)); k <= Math.floor(((q + 1) / parts) * (n - 1)); k++) g.lineTo(at(k), y(data[(head + k) % n])); g.stroke(); } }
      { g.globalAlpha = 1; g.fillStyle = '#fff'; g.shadowColor = color; g.shadowBlur = 18 * u; g.beginPath(); g.arc(at(n - 1) - 4 * u, y(data[(head + n - 3) % n]), (grid ? 5 : 3) * u, 0, 7); g.fill(); g.shadowBlur = 0; }
      g.globalAlpha = 1;
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [grid]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
