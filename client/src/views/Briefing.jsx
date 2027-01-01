/* EXTRA 21  ·  THE BRIEFING: a tape in a dark room. Told only in the city. */
import { useEffect, useRef, useState } from 'react';
import { CITIES } from '../lib/cities.js';
import { drawMap } from '../lib/mapThumb.js';
import { isStill } from '../lib/motion.js';
import { Portrait } from '../lib/Scene.jsx';
import { key as beep, latch } from '../lib/sound.js';

function Typed({ text, onEnd }) {
  const [n, setN] = useState(isStill() ? text.length : 0), end = useRef(onEnd); end.current = onEnd;
  useEffect(() => { if (n >= text.length) { end.current?.(); return; } const t = setTimeout(() => { if (n % 4 === 0) beep(); setN(n + 1); }, 24); return () => clearTimeout(t); }, [n]);
  return <p className="br-text" onClick={() => setN(text.length)} aria-label={text}><span aria-hidden="true">{text.slice(0, n)}<i className={n < text.length ? 'on' : ''} /></span></p>;
}
export default function Briefing({ a, codename, onClose }) {
  const b = a.briefing, cv = useRef(), box = useRef(), [i, setI] = useState(0), [ready, setReady] = useState(false);
  const pages = [['The situation', b.situation], ...(b.contact ? [['Your contact', `${b.contact.name}. ${b.contact.look}. You will hear: “${b.contact.ask}” The only correct answer is: “${b.contact.reply}”`]] : []), ...(b.target ? [['Your route', `First meet ${b.contact.name} in ${b.meet}. Then go to ${b.target.place} and find ${b.target.what}. ${b.contact.name} knows the private key.`]] : []), ['Your orders', b.orders]], page = pages[i], last = i === pages.length - 1, walks = a.steps.filter((s) => s.to);
  useEffect(() => { latch(); box.current?.focus(); const y = document.body.style.overflow; document.body.style.overflow = 'hidden'; drawMap(cv.current, a.city); return () => { document.body.style.overflow = y; }; }, []);
  useEffect(() => setReady(false), [i]);
  return <div className="briefing" role="dialog" aria-modal="true" aria-label={`Briefing: ${a.name}`} tabIndex={-1} ref={box}><canvas ref={cv} className="br-map" aria-hidden="true" />
    <div className="br-room"><header><p>Top secret, for {codename} only</p><h1>{a.name}</h1><p>{a.city}</p></header>
      <svg className="tape" viewBox="0 0 420 190" aria-hidden="true"><rect x="4" y="4" width="412" height="182" rx="16" /><path className="band" d="M112 146Q210 186 308 146" />{[112, 308].map((x) => <g key={x} transform={`translate(${x} 84)`}><g className={ready ? '' : 'spin5'}><circle r="66" /><circle r="42" className="wound" />{[0, 120, 240].map((r) => <path key={r} d="M0 -10L9 -34A35 35 0 0 0 -9 -34Z" transform={`rotate(${r})`} className="hole" />)}<circle r="8" className="hub5" /></g></g>)}<circle cx="210" cy="30" r="7" className={ready ? '' : 'rec'} /></svg>
      <section className="br-page" key={i}>{page[0] === 'Your contact' && <div className="br-face"><Portrait name={b.contact.name} size={150} /></div>}{page[0] === 'Your route' && <svg className="br-route" viewBox="0 0 1000 620" aria-hidden="true"><path d={`M${a.start.x} ${a.start.y}${walks.map((s) => `L${s.to.x} ${s.to.y}`).join('')}`} />{walks.map((s, k) => <g key={k}><circle cx={s.to.x} cy={s.to.y} r="26" /><text x={s.to.x} y={s.to.y + 12}>{k + 1}</text><text x={s.to.x} y={s.to.y + 66} className="nm">{s.to.name}</text></g>)}</svg>}<div><h2>{page[0]}</h2><Typed text={page[1]} onEnd={() => setReady(true)} /></div></section>
      <footer><ol aria-hidden="true">{pages.map((_, k) => <li key={k} className={k <= i ? 'on' : ''} />)}</ol><div className="row">{i > 0 && <button onClick={() => setI(i - 1)}>Back</button>}<button className="go big" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? 'Go into the field' : 'Next'}</button></div></footer></div></div>;
}
