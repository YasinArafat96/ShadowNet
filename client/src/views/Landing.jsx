import { useEffect, useMemo, useRef } from 'react';
import { randomHex, toCoverText } from '../../../shared/crypto/index.js';
import Globe from '../lib/Globe.jsx';
import { Decrypt } from '../lib/ui.jsx';

/* FEATURE 2 (continued)  ·  THE PUBLIC PAGE GIVES NOTHING AWAY
   A captor also sees this page. So it never explains what the system can do,
   and the routes on the globe are decoration, not our real stations. The
   explanation is in Guide.jsx, which opens only after a real sign-in. */
const routes = [[[-12, -77], [40.4, -3.7]], [[59.9, 10.7], [28.6, 77.2]], [[28.6, 77.2], [-31.9, 115.9]], [[40.4, -3.7], [6.5, 3.4]], [[6.5, 3.4], [55.7, 37.6]], [[55.7, 37.6], [37.5, 127]]].map(([from, to]) => ({ from, to }));

export default function Landing({ go, demo }) {
  const wide = typeof innerWidth === 'number' && innerWidth > 860;
  return <div className="landing">
    <div className="sky"><Globe routes={routes} center={wide ? [0.7, 0.52] : [0.5, 0.36]} scale={wide ? 0.47 : 0.46} start={55} /></div>
    <header><span className="brand">ShadowNet</span><button onClick={() => go('login')}>Sign in</button></header>
    <section className="hero">
      <Title />
      <p>Restricted system. If nobody gave you an alias, close this page.</p>
      <div className="row"><button className="go" onClick={() => go('login')}>Sign in</button><button onClick={() => go('register')}>Request access</button></div>
      {demo && <p className="small" style={{ fontSize: 14 }}>Live showcase. The real server code runs inside this page, with sample data that resets when you reload.</p>}
    </section>
    <Wire />
  </div>;
}

// Makes the title as large as the screen allows, whatever font is loaded.
function Title() {
  const ref = useRef();
  useEffect(() => {
    const fit = () => { const el = ref.current; if (!el) return; const box = el.parentElement, room = box.clientWidth - 2 * parseFloat(getComputedStyle(box).paddingLeft), probe = document.createElement('span'); probe.textContent = 'ShadowNet'; probe.style.cssText = 'position:absolute;visibility:hidden;font-size:100px'; el.append(probe); const w = probe.offsetWidth; probe.remove(); el.style.fontSize = Math.min((room / w) * 97, innerHeight * 0.42) + 'px'; };
    fit(); document.fonts?.ready.then(fit); document.fonts?.addEventListener?.('loadingdone', fit); addEventListener('resize', fit);
    return () => { removeEventListener('resize', fit); document.fonts?.removeEventListener?.('loadingdone', fit); };
  }, []);
  return <h1 ref={ref}><Decrypt text="ShadowNet" /></h1>;
}

// A running wire of cover text: real ciphertext, written as harmless sentences.
function Wire() {
  const lines = useMemo(() => { const hex = () => randomHex(256), one = (t) => toCoverText([{ a: hex(), b: hex() }], t).slice(0, 5); return [...one('cargo'), ...one('culinary'), ...one('itinerary')]; }, []);
  return <div className="wire" aria-hidden="true"><div>{[...lines, ...lines].map((l, i) => <span key={i}>{l}</span>)}</div></div>;
}
