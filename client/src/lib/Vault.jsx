// The vault door shown after both sign-in steps are accepted. It is a real 3D
// scene made with CSS: a steel wall with a hole, a door built from stacked
// discs so that it has thickness, 12 bolts and a hand wheel.
// Order: wheel spins, bolts pull back, door swings open, camera moves through.
import { useEffect } from 'react';

const BOLTS = Array.from({ length: 12 }, (_, i) => i * 30 + 15);

function sound() {
  let a; try { a = new AudioContext(); } catch { return () => {}; }
  const t = a.currentTime + 0.05, out = a.createGain(); out.gain.value = 0.5; out.connect(a.destination);
  const hit = (at, hz, vol, len, type = 'triangle') => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(hz, t + at); o.frequency.exponentialRampToValueAtTime(hz * 0.5, t + at + len); g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + len); };
  for (let i = 0; i < 13; i++) hit(0.15 + 0.85 * (0.5 - Math.cos((i / 12) * Math.PI) / 2), 1300, 0.05, 0.03, 'square'); // ratchet
  BOLTS.forEach((_, i) => hit(1.02 + i * 0.022, 210, 0.16, 0.07));
  hit(1.36, 62, 0.9, 0.5, 'sine'); // the door unlocks
  const n = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate, a.sampleRate), d = b.getChannelData(0), f = a.createBiquadFilter(), g = a.createGain(); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; n.buffer = b; f.type = 'bandpass'; f.frequency.value = 2600; g.gain.value = 0.1; n.connect(f).connect(g).connect(out); n.start(t + 1.38); // air
  return () => a.close().catch(() => {});
}

export default function Vault({ onSkip }) {
  useEffect(sound, []);
  return <div className="vault" onClick={onSkip}>
    <div className="v-light" /><div className="v-cam"><div className="v-shake">
      {[1, 2, 3, 4, 5, 6].map((k) => <i key={k} className="v-tunnel" style={{ '--k': k }} />)}
      <div className="v-wall" />
      <div className="v-frame" /><div className="v-hinge" /><div className="v-hinge low" />
      <div className="v-door">
        {Array.from({ length: 13 }, (_, k) => <i key={k} className="v-slab" style={{ '--k': 13 - k }} />)}
        <div className="v-face" />
        <svg className="v-bolts" viewBox="-100 -100 200 200"><defs><linearGradient id="v-steel" x1="0" x2="1"><stop offset="0" stopColor="#3a474c" /><stop offset=".35" stopColor="#f1f7f8" /><stop offset=".6" stopColor="#93a4aa" /><stop offset="1" stopColor="#26323700" stopOpacity="1" /></linearGradient></defs>
          {BOLTS.map((a, i) => <g key={a} transform={`rotate(${a})`}><rect x="-8" y="-85" width="16" height="20" rx="2" fill="#0c171b" /><rect x="-5" y="-105" width="10" height="36" rx="2.5" fill="url(#v-steel)" className="v-bolt" style={{ animationDelay: `${1.02 + i * 0.022}s` }} /><rect x="-9.5" y="-73" width="19" height="12" rx="2" fill="url(#v-steel)" stroke="#0b1418" strokeWidth=".8" /></g>)}</svg>
        <div className="v-dish" />
        <div className="v-wheel shade"><Wheel /></div><div className="v-wheel"><Wheel lit /></div>
      </div>
      {Array.from({ length: 16 }, (_, i) => <b key={i} className="v-steam" style={{ '--a': `${i * 22.5}deg`, animationDelay: `${1.36 + (i % 4) * 0.04}s` }} />)}
    </div></div>
    <p className="v-text" role="status">Access granted</p>
  </div>;
}

const Wheel = ({ lit }) => <svg viewBox="-100 -100 200 200" aria-hidden="true">
  {lit && <defs><linearGradient id="v-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff3cf" /><stop offset=".3" stopColor="#e9b355" /><stop offset=".62" stopColor="#8c5a18" /><stop offset="1" stopColor="#f0c478" /></linearGradient><radialGradient id="v-ball" cx="35%" cy="30%"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor="#f0bf6a" /><stop offset="1" stopColor="#6b4210" /></radialGradient></defs>}
  {[0, 72, 144, 216, 288].map((a) => <g key={a} transform={`rotate(${a})`}><path d="M-7 -10L-4 -86H4L7 -10Z" fill={lit ? 'url(#v-brass)' : '#000'} />{lit && <path d="M-2.5 -14L-1.5 -84" stroke="#fff6dc" strokeWidth="1.4" opacity=".7" />}<circle cy="-88" r="10" fill={lit ? 'url(#v-ball)' : '#000'} /></g>)}
  <circle r="62" fill="none" stroke={lit ? '#5d390d' : '#000'} strokeWidth="13" />{lit && <><circle r="62" fill="none" stroke="url(#v-brass)" strokeWidth="10" /><circle r="64.5" fill="none" stroke="#fff2cd" strokeWidth="1.3" opacity=".75" /></>}
  <circle r="25" fill={lit ? 'url(#v-ball)' : '#000'} stroke="#4a2d0a" />{lit && [0, 60, 120, 180, 240, 300].map((a) => <circle key={a} cx={17 * Math.cos((a * Math.PI) / 180)} cy={17 * Math.sin((a * Math.PI) / 180)} r="2.4" fill="#4a2d0a" />)}
</svg>;
