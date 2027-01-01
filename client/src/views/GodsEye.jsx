/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 23  ·  GOD'S EYE  ·  real Google satellite map and Street View    ║
   ║  REQUIREMENT 11 + 12: only a signed-in agent gets this page and the key. ║
   ║  Google can see which places are opened here, so this page never sends   ║
   ║  names, dispatches or mission data to Google. Only the chosen place.     ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useRef, useState } from 'react';
import { PLACES, readPoint } from '../../../shared/places.js';
import { SECTORS } from '../../../shared/sectors.js';
import { loadGoogle, mapFrame, outside, streetFrame, whenRefused } from '../lib/googleMaps.js';
import { isStill } from '../lib/motion.js';
import { State, useLoad } from '../lib/ui.jsx';

const nice = (p) => `${Math.abs(p.lat).toFixed(5)}° ${p.lat < 0 ? 'S' : 'N'}, ${Math.abs(p.lng).toFixed(5)}° ${p.lng < 0 ? 'W' : 'E'}`;
export default function GodsEye({ me, demo }) {
  const load = useLoad('/eye'), [refused, setRefused] = useState('');
  const home = { lat: SECTORS[me.sector][0], lng: SECTORS[me.sector][1] };
  if (demo) return <div className="page"><header><h1>God’s eye</h1></header><div className="blank"><p>This page shows real Google satellite pictures and Street View. The online showcase is not allowed to load Google Maps, so open it in ShadowNet on your own computer.</p></div></div>;
  return <State load={load}>{({ key }) => (key && !refused ? <Live mapsKey={key} home={home} onRefused={setRefused} /> : <Frames home={home} note={refused} />)}</State>;
}

function Bar({ onGo, error, busy, children, hint }) {
  const [text, setText] = useState('');
  return <div className="bar8"><form onSubmit={(e) => { e.preventDefault(); if (text.trim()) onGo(readPoint(text) ?? text.trim()); }}><input type="search" autoComplete="off" aria-label="Find a place" placeholder={hint} value={text} onChange={(e) => setText(e.target.value)} /><button className="go" disabled={busy}>Find</button></form>
    <select aria-label="Known places" value="" onChange={(e) => { const [, , lat, lng] = PLACES[e.target.value]; setText(''); onGo({ lat, lng }, true); }}><option value="" disabled>Known places</option>{PLACES.map(([n, c], i) => <option key={n} value={i}>{n}, {c}</option>)}</select>{children}{error && <p className="error" role="alert">{error}</p>}</div>;
}

/* ---- With a key: one map and one street camera, connected ---- */
function Live({ mapsKey, home, onRefused }) {
  const mapBox = useRef(), streetBox = useRef(), g = useRef({}), [ready, setReady] = useState(false), [error, setError] = useState(''), [street, setStreet] = useState(null), [flat, setFlat] = useState(false), [info, setInfo] = useState({ ...home, zoom: 3 });
  useEffect(() => {
    let on = true; whenRefused(() => onRefused('Google did not accept the key in your .env file, so the simple version is open. Check that the key is correct, that “Maps JavaScript API” is switched on, and that http://127.0.0.1:5173 is an allowed website.'));
    loadGoogle(mapsKey).then((maps) => {
      if (!on || !mapBox.current) return; const map = new maps.Map(mapBox.current, { center: home, zoom: 3, mapTypeId: 'hybrid', tilt: 45, streetViewControl: true, mapTypeControl: false, fullscreenControl: false, gestureHandling: 'greedy', clickableIcons: false, backgroundColor: '#03090b' });
      const pano = new maps.StreetViewPanorama(streetBox.current, { visible: false, addressControl: true, motionTracking: false, fullscreenControl: false, enableCloseButton: false }); map.setStreetView(pano); Object.assign(g.current, { maps, map, pano, service: new maps.StreetViewService(), roads: new maps.StreetViewCoverageLayer() });
      map.addListener('click', (e) => stand(e.latLng.toJSON())); map.addListener('idle', () => { const c = map.getCenter(); setInfo({ lat: c.lat(), lng: c.lng(), zoom: map.getZoom() }); });
      // The map follows when you walk, and the little man shows where you look.
      pano.addListener('position_changed', () => { const p = pano.getPosition(); if (p && pano.getVisible()) { map.panTo(p); setStreet((s) => ({ ...s, lat: p.lat(), lng: p.lng() })); } }); pano.addListener('visible_changed', () => { if (pano.getVisible()) setStreet((s) => s ?? pano.getPosition()?.toJSON() ?? null); });
      setReady(true); fly(home, 12);
    }).catch((e) => on && setError(e.message));
    return () => { on = false; clearInterval(g.current.timer); whenRefused(() => {}); };
  }, []);
  useEffect(() => { const { maps, map, pano } = g.current; if (!maps) return; maps.event.trigger(pano, 'resize'); if (street) map.panTo({ lat: street.lat, lng: street.lng }); }, [!!street]);
  // From far away down to the street, like a satellite.
  const fly = (to, zoom, then) => { const { map } = g.current; clearInterval(g.current.timer); if (isStill()) { map.setCenter(to); map.setZoom(zoom); then?.(); return; } let z = Math.min(map.getZoom(), 4); map.setZoom(z); map.setCenter(to); g.current.timer = setInterval(() => { if (z >= zoom) { clearInterval(g.current.timer); then?.(); return; } map.setZoom(++z); map.setCenter(to); }, 420); };
  const stand = async (at, radius = 60) => { const { service, pano, maps } = g.current; setError(''); try { const { data } = await service.getPanorama({ location: at, radius, preference: maps.StreetViewPreference.NEAREST, sources: [maps.StreetViewSource.OUTDOOR] }); const p = data.location.latLng; pano.setPano(data.location.pano); pano.setPov({ heading: p.equals(new maps.LatLng(at)) ? 0 : headTo(p.toJSON(), at), pitch: 4 }); pano.setVisible(true); setStreet({ ...p.toJSON(), date: data.imageDate }); } catch { setError('Google has no street pictures here. The blue lines show where you can stand.'); g.current.roads.setMap(g.current.map); } };
  const find = async (q, known) => { const { maps } = g.current; if (!maps) return; setError(''); let at = q; leave(); if (typeof q === 'string') { try { const { results } = await new maps.Geocoder().geocode({ address: q }); at = results[0].geometry.location.toJSON(); } catch (e) { setError(e.code === 'ZERO_RESULTS' ? 'Nothing was found. Try another name.' : 'The search did not work. Switch on “Geocoding API” for your key, or paste coordinates.'); return; } } fly(at, 18, known ? () => stand(at, 200) : undefined); };
  const leave = () => { g.current.pano?.setVisible(false); setStreet(null); };
  return <section className={`eye8 ${street ? 'two' : ''}`}><h1 className="hide8">God’s eye</h1><Bar onGo={find} error={error} busy={!ready} hint="City, address, coordinates or a Google Maps link"><button aria-pressed={flat} disabled={!ready} onClick={() => { g.current.map.setMapTypeId(flat ? 'hybrid' : 'roadmap'); setFlat(!flat); }}>{flat ? 'Satellite' : 'Road map'}</button>{street ? <button onClick={leave}>Back to the sky</button> : <button disabled={!ready} onClick={() => stand({ lat: info.lat, lng: info.lng }, 300)}>Go down to the street</button>}</Bar>
    <div className="views8"><div className="view8" ref={streetBox} hidden={!street} /><div className="view8" ref={mapBox} /></div>
    <p className="foot8" role="status">{!ready && !error ? 'Connecting to Google Maps' : street ? <>Standing at {nice(street)}{street.date ? `. Picture from ${street.date}` : ''}. <a href={outside(street, true)} target="_blank" rel="noreferrer">Open in Google Maps</a></> : <>Above {nice(info)}. Click any street to stand there.</>}</p></section>;
}
const headTo = (a, b) => { const r = Math.PI / 180, d = (b.lng - a.lng) * r; return (Math.atan2(Math.sin(d) * Math.cos(b.lat * r), Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos(d)) / r + 360) % 360; };

/* ---- Without a key: two Google frames ---- */
function Frames({ home, note }) {
  const [at, setAt] = useState(home), [zoom, setZoom] = useState(12), [street, setStreet] = useState(false), [error, setError] = useState(''), point = typeof at !== 'string';
  const go = (q, known) => { setError(''); setAt(q); setZoom(18); setStreet(!!known); };
  return <section className={`eye8 ${street ? 'two' : ''}`}><h1 className="hide8">God’s eye</h1><Bar onGo={go} error={error} hint="City, address, coordinates or a Google Maps link">{street ? <button onClick={() => setStreet(false)}>Back to the sky</button> : <button onClick={() => (point ? setStreet(true) : setError('Street View needs an exact point. In Google Maps, right-click the street, copy the two numbers and paste them here.'))}>Go down to the street</button>}</Bar>
    <div className="views8">{street && <iframe className="view8" title="Street View" src={streetFrame(at)} allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}<iframe className="view8" title="Satellite map" src={mapFrame(at, zoom)} allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>
    <p className="foot8" role="status">{note ? <strong>{note} </strong> : 'Simple version. With a Google key you can click any street on the map. '}{point && <a href={outside(at, street)} target="_blank" rel="noreferrer">Open in Google Maps</a>}</p></section>;
}
