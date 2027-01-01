// EXTRA 2: the safe. Its dials spin while the attack works. A broken key opens
// the door. Against ShadowNet the drill snaps and the door stays closed.
export default function Safe({ state, secret }) {
  return <div className={`safe4 s-${state}`} role="img" aria-label={{ idle: 'A closed safe', run: 'The safe is under attack', broken: 'The safe is open', held: 'The safe held, the drill is broken' }[state]}>
    <div className="vaultbox"><div className="inside">{secret && <p><small>Secret</small>{secret}</p>}</div>
      <div className="door4"><div className="dials4">{[0, 1, 2].map((i) => <svg key={i} viewBox="0 0 100 100" className={`d4 d4-${i}`} aria-hidden="true"><circle cx="50" cy="50" r="46" />{Array.from({ length: 20 }, (_, k) => <path key={k} d={`M50 ${k % 5 ? 10 : 8}V${k % 5 ? 16 : 21}`} transform={`rotate(${k * 18} 50 50)`} />)}<circle cx="50" cy="50" r="22" className="knob" /><path className="mark4" d="M50 30V46" /></svg>)}</div>
        <svg viewBox="0 0 120 120" className="wheel4" aria-hidden="true">{[0, 60, 120].map((a) => <path key={a} d="M60 10V110" transform={`rotate(${a} 60 60)`} />)}<circle cx="60" cy="60" r="34" /><circle cx="60" cy="60" r="14" className="hub4" /></svg></div></div>
    <svg viewBox="0 0 260 80" className="drill4" aria-hidden="true"><g className="body4"><path className="metal" d="M0 14h104l16 12v24l-16 12H70l-6 18H34l4-18H0z" /><path className="grip" d="M12 24h66v26H12z" /><path className="metal" d="M120 30h22v16h-22z" /><path className="bit4" d="M142 33h36v10h-36zM148 33l8 10M160 33l8 10M170 33l6 8" /></g><path className="tip4" d="M178 33h34l16 5-16 5h-34zM184 33l8 10M196 33l8 10" /></svg>
    <i className="sparks4" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <b key={i} style={{ '--a': `${100 + i * 15}deg`, '--l': `${40 + ((i * 37) % 50)}px`, '--w': `${(i % 5) * 0.09}s` }} />)}</i>
  </div>;
}
