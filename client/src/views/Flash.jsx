/* EXTRA 13  ·  FLASH PRIORITY  ·  the alarm that takes over the screen */
import { useEffect } from 'react';
import { Portrait } from '../lib/Scene.jsx';
import { ago } from '../lib/ui.jsx';

export default function Flash({ flash, onOpen, onLater }) {
  useEffect(() => {
    let a; try { a = new AudioContext(); } catch { return; }
    for (let i = 0; i < 6; i++) { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * 0.26; o.type = 'sawtooth'; o.frequency.value = i % 2 ? 620 : 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.25); }
    return () => { a.close().catch(() => {}); };
  }, [flash.id]);
  return <div className="flash" role="alertdialog" aria-modal="true" aria-label="Flash message"><div>
    <h1>Flash</h1><div className="from"><Portrait name={flash.from} size={76} /><p><strong>{flash.title}</strong><br />{flash.from}, {flash.sector}, {ago(flash.at)}</p></div>
    <div className="row"><button className="go" autoFocus onClick={onOpen}>{flash.voice ? 'Hear it now' : 'Read it now'}</button><button onClick={onLater}>Later</button></div>
  </div></div>;
}
