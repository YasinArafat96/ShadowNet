/* FEATURE 6: the dead-man timer follows the operative to every page. A strip
   warns at 25% and 10%, and the screen loses its signal when they go dark. */
import { isStill } from '../lib/motion.js';
import { useEffect, useRef, useState } from 'react';
import { stageOf } from '../lib/Heart.jsx';
import { flatline, tick } from '../lib/sound.js';
import { clock, useNow } from '../lib/ui.jsx';

const shown = new Set();
export default function Lifeline({ self, page, go }) {
  const now = useNow(1000), stage = stageOf(self, now), [black, setBlack] = useState(false);
  const left = self ? self.dueAt - now : 0, last = self ? self.dueAt + self.graceMs - now : 0;
  useEffect(() => { if ((stage === 'red' || stage === 'grace') && left < 60e3) tick(stage === 'grace' || left < 10e3); }, [now]);
  useEffect(() => { if (stage === 'dark' && !shown.has(self.triggeredAt)) { shown.add(self.triggeredAt); setBlack(true); flatline(); } }, [stage]);
  return <>
    {black && <Blackout onDone={() => { setBlack(false); go('deadman'); }} />}
    {page !== 'deadman' && ['low', 'red', 'grace', 'dark'].includes(stage) && <div className={`strip ${stage}`} role="status">
      <strong>{stage === 'dark' ? 'You went dark' : stage === 'grace' ? `Last chance ${clock(last)}` : `Check in within ${clock(left)}`}</strong>
      <button onClick={() => go('deadman')}>{stage === 'dark' ? 'Take the letters back' : 'Check in'}</button></div>}
  </>;
}

// Lost signal: static, torn picture, then black.
function Blackout({ onDone }) {
  const ref = useRef(), [step, setStep] = useState(0);
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'), W = (cv.width = 240), H = (cv.height = 150), img = g.createImageData(W, H), still = isStill(), t0 = performance.now(); let raf, last = 0;
    const draw = (t) => { raf = requestAnimationFrame(draw); if (t - last < 45) return; last = t; const k = (t - t0) / 2600, bar = Math.random() * H; for (let i = 0; i < W * H; i++) { const y = (i / W) | 0, v = Math.random() * (Math.abs(y - bar) < 9 ? 255 : 150) * Math.max(0.12, 1 - k), p = i * 4; img.data[p] = v * 1.05; img.data[p + 1] = v * 0.9; img.data[p + 2] = v * 0.88; img.data[p + 3] = 255; } g.putImageData(img, 0, 0); };
    if (!still) raf = requestAnimationFrame(draw);
    const a = setTimeout(() => setStep(1), still ? 0 : 1900); return () => { cancelAnimationFrame(raf); clearTimeout(a); };
  }, []);
  return <div className={`blackout s${step}`} role="alertdialog" aria-modal="true" aria-label="You went dark"><canvas ref={ref} aria-hidden="true" />
    {step === 0 ? <h1 className="tear" data-t="Signal lost">Signal lost</h1> : <div><h1 className="tear" data-t="You went dark">You went dark</h1><p>You missed the check-in. Your sealed letters are now with the people you chose.</p><button autoFocus onClick={onDone}>I am still here</button></div>}</div>;
}
