import { useMemo, useState } from 'react';
import CityMap from './CityMap.jsx';
import Globe from '../lib/Globe.jsx';
import { api } from '../lib/api.js';
import { ago, clock, useAction, useLoad, useNow } from '../lib/ui.jsx';
import { SECTORS } from '../../../shared/sectors.js';

const LINE = { green: 'The network is calm.', amber: 'Be careful. Something is moving.', crimson: 'Essential traffic only.' };

export default function Situation({ me, ops, go, target }) {
  const wide = innerWidth > 860, feed = useLoad('/dispatches'), sw = useLoad('/switch'), now = useNow(), act = useAction();
  const [flying, setFlying] = useState(target?.city ? SECTORS[target.city] : null), [city, setCity] = useState(target?.city ?? null);
  // Click a station: the globe flies there first, then the city map opens.
  const visit = (sector) => { if (flying) return; setFlying(SECTORS[sector]); setTimeout(() => setCity(sector), 750); };
  // All cities can be opened. Cities with agents glow and pulse.
  const cities = useMemo(() => { const busy = new Map((ops?.stations ?? []).map((x) => [x.sector, x])); return Object.entries(SECTORS).map(([sector, at]) => busy.get(sector) ?? { sector, at }); }, [ops]);
  const left = sw.data ? sw.data.dueAt - now : 0;
  return <><div className="situation">
    <div className="map"><Globe onPick={visit} focus={flying} stations={cities} routes={ops?.routes} posture={ops?.posture} center={wide ? [0.67, 0.5] : [0.5, 0.52]} scale={wide ? 0.46 : 0.42} start={SECTORS[me.sector]?.[1] ?? 60} /></div>
    <div className="over">
      <div><h1>{me.sector}</h1><p style={{ fontSize: 20, marginTop: 10 }}>{LINE[ops?.posture ?? 'green']} {ops ? `${ops.stations.reduce((n, s) => n + s.agents, 0)} people on ${ops.stations.length} stations.` : ''}</p><p style={{ marginTop: 14 }}>Drag the globe to turn it any way, scroll to zoom, and click a city to open its map. <button className="link" onClick={() => go('guide')}>New here? Read the field guide</button></p></div>
      {/* EXTRA 21 */}{ops && <div className="job5"><small>{ops.job ? `Your mission, ${ops.job.city}` : 'You have no mission'}</small>{ops.job && <strong>{ops.job.name}</strong>}<button onClick={() => go('missions')}>{!ops.job ? 'See the offers' : ops.job.status === 'briefed' ? 'Continue the mission' : ops.job.here ? 'Hear the briefing' : 'Open the mission'}</button></div>}
      {me.role === 'handler'
        ? <div><div className="count">{ops?.unread ?? 0}</div><p>alerts waiting for you</p><button style={{ marginTop: 12 }} className={ops?.unread ? 'go' : ''} onClick={() => go('console')}>Open command console</button></div>
        : sw.data?.armed ? <div><div className={`count ${left < 60e3 ? 'crit' : ''}`}>{sw.data.triggeredAt ? 'Dark' : clock(left)}</div><p>{sw.data.triggeredAt ? 'You missed the check-in. Your letters were released.' : left < 0 ? 'Last chance. Check in now' : 'until your sealed letters are released'}</p><button className="go" style={{ marginTop: 12 }} disabled={act.busy} onClick={() => act.run(async () => { if (sw.data.hasPin) return go('deadman'); await api.post('/switch/checkin'); await sw.reload(); }, 'Heartbeat received.')}>Check in</button>{act.message}</div>
          : sw.data && <div><p className="muted">Your dead-man switch is off.</p><button style={{ marginTop: 12 }} onClick={() => go('deadman')}>Set it up</button></div>}
      <div><h3 style={{ marginBottom: 10 }}>Latest dispatches</h3>
        <ul className="lines">{feed.data?.dispatches.filter((d) => d.status === 'live').slice(0, wide ? 4 : 3).map((d) => <li key={d.id}><button onClick={() => go(d.voice ? 'voice' : 'dispatches', d.maxReads ? null : { open: d.id })}><span>{d.title ?? 'Sealed, opens once'}</span><small>{d.voice ? 'Voice, ' : ''}{d.author?.codename}, {ago(d.createdAt)}</small></button></li>)}</ul>
        {feed.error && <p className="error">{feed.error}</p>}
      </div>
    </div>
  </div>
    {city && <CityMap city={city} first={target?.city === city ? target.mission : null} go={go} me={me} onClose={() => { setCity(null); setFlying(null); }} />}</>;
}
