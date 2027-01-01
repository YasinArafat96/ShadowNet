/* EXTRA 15  ·  HEARTBEAT WALL (the handler watches all operatives at once) */
import { useState } from 'react';
import Envelope from '../lib/Envelope.jsx';
import Heart, { stageOf } from '../lib/Heart.jsx';
import { Portrait } from '../lib/Scene.jsx';
import { heartbeat, thud } from '../lib/sound.js';
import { State, ago, clock, useLoad, useNow } from '../lib/ui.jsx';

const ORDER = ['dark', 'grace', 'red', 'low', 'calm', 'off'];
// With sound, you hear the operative whose time runs out first.
export default function Wall({ sound }) {
  const load = useLoad('/switch/watch', 4000), now = useNow(1000);
  return <State load={load}>{(all) => { const list = all.map((s) => ({ ...s, stage: stageOf(s, now) })).sort((a, b) => ORDER.indexOf(a.stage) - ORDER.indexOf(b.stage) || a.dueAt - b.dueAt); const heard = sound && list.find((s) => !['dark', 'off'].includes(s.stage) && !s.tampered)?.id; return list.length ? <div className="wall">{list.map((s) => <article key={s.id} className={`bed ${s.stage}`}>
    <header><Portrait name={s.codename} size={46} /><div><h3>{s.codename}</h3><small>{s.sector}</small></div><strong>{s.tampered ? 'Tampered' : { off: 'Not armed', dark: 'Dark', grace: 'Late' }[s.stage] ?? clock(s.dueAt - now)}</strong></header>
    <Heart stage={s.stage} grid={false} onBeat={s.id === heard ? heartbeat : undefined} className="heart small" />
    <small>{s.tampered ? 'This record failed its integrity check.' : s.stage === 'off' ? 'No timer is running.' : s.stage === 'dark' ? `Signal lost ${ago(s.triggeredAt)}` : s.stage === 'grace' ? `Goes dark in ${clock(s.dueAt + s.graceMs - now)}` : `Last heartbeat ${ago(s.lastCheckIn)}`}</small>
    {s.letters?.map((l) => <Letter key={l.id} l={l} from={s.codename} />)}
  </article>)}</div> : <p className="muted">You have no active operatives.</p>; }}</State>;
}

export function Letter({ l, from }) {
  const [open, setOpen] = useState(false);
  return <div className="received"><Envelope from={from} title={l.title} mode={open ? 'cracked' : 'sealed'} onClick={open ? undefined : () => { setOpen(true); thud(); }}>{!open && <em>Break the seal</em>}</Envelope>
    {open && <div className="paper letter"><h2>{l.title}</h2><p className="body">{l.body}</p><small>{from}</small></div>}</div>;
}
