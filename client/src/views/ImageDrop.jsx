/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 3  ·  IMAGE DROP: THE DARKROOM                                    ║
   ║  Hide a message, photo or map in a picture. Everything is encrypted and  ║
   ║  hidden inside this browser. The engine is shared/crypto/pixels.js.      ║
   ║  EXTRA 18: leave the picture for an agent.   EXTRA 19: enemy scanner.    ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { useEffect, useRef, useState } from 'react';
import { canonical, fromUtf8, randomHex, sha256Hex, unwrapWithPassphrase, utf8, wrapWithPassphrase } from '../../../shared/crypto/index.js';
import { develop, expose, filmFromText, filmToText, fingerprint, hideOldWay, pack, readOldWay, reveal, samePicture, scanPicture } from '../../../shared/crypto/pixels.js';
import { api, localTrace } from '../lib/api.js';
import { CITIES, paintCity, placeNear } from '../lib/cities.js';
import { coverFromFile, newSeed, paintCover, SCENES, toJpeg, W, H } from '../lib/covers.js';
import { appear, burnPhoto, fall } from '../lib/darkroom.js';
import PasswordInput from '../lib/PasswordInput.jsx';
import Print from '../lib/Print.jsx';
import { openPicture, writePng } from '../lib/png.js';
import { scanned, thud } from '../lib/sound.js';
import { Field, Hold, Tabs, clock, useAction, useLoad, useNow } from '../lib/ui.jsx';
import { isStill } from '../lib/motion.js';

const breathe = () => new Promise((r) => setTimeout(r, 40)); // lets the button change before the heavy maths
const copy = (im) => new ImageData(new Uint8ClampedArray(im.data), im.width, im.height);
const bytesOf = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const urlOf = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return `data:image/jpeg;base64,${btoa(s)}`; };
const digestOf = ({ s, ...info }, bin) => sha256Hex(canonical({ info, photo: sha256Hex(bin) }));
const save = (blob, name) => { const a = document.createElement('a'); a.download = name; a.href = URL.createObjectURL(blob); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const FilePick = ({ id, children, onFile, accept = 'image/*' }) => <label className="filepick"><input id={id} type="file" accept={accept} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onFile(f); }} /><span>{children}</span></label>;

export default function ImageDrop({ demo, me, target, refreshOps }) {
  const [tab, setTab] = useState(target?.open ? 'develop' : 'hide'), [made, setMade] = useState(null), [tray, setTray] = useState(null), drops = useLoad('/drops', 5000), act = useAction();
  const collect = (d) => act.run(async () => { const r = await api.post(`/drops/${d.id}/collect`); setTab('develop'); const film = filmFromText(r.film, r.cover.w, r.cover.h), im = await paintCover(r.cover); develop(im.data, film); setTray({ image: im, drop: r, n: Date.now() }); drops.reload(); refreshOps(); });
  const back = (d) => act.run(async () => { await api.del(`/drops/${d.id}`); await drops.reload(); refreshOps(); });
  useEffect(() => { const d = target?.open && drops.data?.find((x) => x.id === target.open && x.status === 'waiting' && !x.sent); if (d && !tray) collect(d); }, [!!drops.data]);
  return <div className="page darkroom"><div className="safelight" aria-hidden="true"><i /></div>
    <header><h1>Image drop</h1><p className="muted">Hide a secret inside an ordinary picture. Anyone can look at it. Only the right passphrase brings the secret out.</p></header>
    <Rope drops={drops} busy={act.busy} onCollect={collect} onBack={back} />{act.message}
    <Tabs label="Darkroom" value={tab} onChange={setTab} items={[['hide', 'Hide a secret'], ['develop', 'Develop a picture'], ['scan', 'Enemy scanner']]} />
    <div hidden={tab !== 'hide'}><Hide demo={demo} me={me} made={made} setMade={setMade} onLeft={() => { drops.reload(); }} onScan={() => setTab('scan')} onDevelop={() => { setTray({ image: made.image, n: Date.now() }); setTab('develop'); }} /></div>
    {tab === 'develop' && <Develop key={tray?.n ?? 0} tray={tray} setTray={setTray} made={made} onBurned={() => { drops.reload(); refreshOps(); }} />}
    {tab === 'scan' && <Scanner made={made} />}
  </div>;
}

/* EXTRA 18: photos hanging on a string. Pictures left for me, and pictures I left. */
function Rope({ drops, busy, onCollect, onBack }) {
  const now = useNow(1000), all = (drops.data ?? []).slice(0, 8), n = Math.max(all.length, 1);
  return <section className="rope" aria-label="Picture drops"><svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6Q500 78 1000 6" /></svg>
    {drops.error ? <p className="error" role="alert">{drops.error}</p> : !drops.data ? <p className="muted">Looking for pictures…</p> : !all.length ? <p className="muted empty">The string is empty. A picture that somebody leaves for you hangs here until you collect it.</p>
      : <ul>{all.map((d, i) => { const x = (i + 0.5) / n, sag = 4 * x * (1 - x) * 34, live = d.status === 'waiting', mine = !d.sent; return <li key={d.id} className={`${live && mine ? 'forme' : ''} ${live ? '' : 'spent3'}`} style={{ '--sag': `${sag}px`, '--d': `${-i * 0.9}s`, '--r': `${[-2.4, 1.8, -1.2, 2.6][i % 4]}deg` }}><i className="peg" /><div className="polaroid"><div className="face"><svg viewBox="0 0 60 40" aria-hidden="true">{live ? <path d="M4 34l14-16 10 11 8-8 20 13zM44 13a4 4 0 100-8 4 4 0 000 8" /> : <path d="M16 6l28 28M44 6L16 34" />}</svg></div>
        <strong>{d.status === 'tampered' ? 'Changed record' : mine ? `From ${d.person}` : `For ${d.person}`}</strong>{d.sector && <small>{d.sector}, {d.place}</small>}
        <small>{d.status === 'tampered' ? 'Locked, failed its check' : d.status === 'locked' ? 'The author keys are gone' : live ? `${d.collectedAt ? 'Collected. ' : ''}${clock(d.expiresAt - now)} left` : { collected: 'Collected and wiped', expired: 'Time ran out, wiped', burned: 'Burned' }[d.status]}</small>
        {live && (mine ? <button className="go" disabled={busy} onClick={() => onCollect(d)}>{d.collectedAt ? 'Open again' : 'Collect'}</button> : <button disabled={busy} onClick={() => onBack(d)}>Take it back</button>)}</div></li>; })}</ul>}
  </section>;
}

function Hide({ demo, me, made, setMade, onLeft, onScan, onDevelop }) {
  const [recipe, setRecipe] = useState(() => ({ scene: 'harbour', seed: newSeed(), w: W, h: H })), [clean, setClean] = useState(null), [f, setF] = useState({ kind: 'text', text: 'The list is inside the red guidebook.', pass: '', cover: '', cover2: '' }), [two, setTwo] = useState(false), [sign, setSign] = useState(true), [photo, setPhoto] = useState(null), [view, setView] = useState({}), over = useRef(), frame = useRef(), act = useAction(), pick = useAction(), [falling, setFalling] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value }), change = (r) => { setRecipe(r); setMade(null); setView({}); };
  useEffect(() => { let on = true; setClean(null); paintCover(recipe).then((im) => on && setClean(im)); return () => { on = false; }; }, [recipe]);
  const hide = (e) => { e.preventDefault(); act.run(async () => {
    if (f.kind !== 'text' && !photo) throw new Error(f.kind === 'map' ? 'Mark the place on the map first.' : 'Choose the photo that you want to hide.');
    if (two && f.pass === f.cover2) throw new Error('The two passphrases must be different.');
    setView({}); setMade(null); await breathe();
    const t = localTrace('Image drop'), bin = f.kind === 'text' ? new Uint8Array() : bytesOf(photo.b64), seen = fingerprint(clean.data, clean.width, clean.height);
    const parts = [{ info: { k: f.kind, t: f.text.trim(), n: randomHex(8), f: seen, ...(photo?.place && f.kind === 'map' && { p: photo.place }) }, bin, pass: f.pass }]; if (two) parts.push({ info: { k: 'text', t: f.cover.trim(), n: randomHex(8), f: seen }, bin: new Uint8Array(), pass: f.cover2 });
    // The server signs only the hashes. It never sees the message.
    if (sign) { const { sigs } = await api.post('/drops/sign', { digests: parts.map((p) => digestOf(p.info, p.bin)) }); parts.forEach((p, i) => { p.info.s = sigs[i]; }); }
    const film = expose(parts.map((p) => ({ content: pack(p.info, p.bin), pass: p.pass })), clean.width, clean.height, t.trace), image = copy(clean), stats = develop(image.data, film);
    t.trace('LSB', 'Bits written into the picture', { 'values used': stats.used, 'values that moved by 1': stats.changed }); t.done();
    const spots = []; for (let i = 0; spots.length < 1500; i += 1 + Math.floor(Math.random() * (film.length / 2600))) { const s = i % film.length; for (let j = s; j < film.length; j++) if (film[j] >= 0) { const px = Math.floor(j / 3); spots.push([px % clean.width, Math.floor(px / clean.width), film[j]]); break; } }
    setFalling(true); frame.current?.scrollIntoView({ block: 'center', behavior: isStill() ? 'auto' : 'smooth' }); let im = null; if (photo && f.kind !== 'text') { im = new Image(); im.src = `data:image/jpeg;base64,${photo.b64}`; await im.decode(); }
    await breathe(); await fall(over.current, { text: f.text, image: im, spots, w: clean.width }); setFalling(false); thud();
    setMade({ image, before: clean, recipe, film, stats, two });
  }); };
  const own = (file) => pick.run(async () => change(await coverFromFile(file)));
  const secretPhoto = (file) => pick.run(async () => setPhoto({ ...(await toJpeg(file, 4600, [340, 290, 240, 190, 150])) })), share = made && (made.stats.changed / (made.image.width * made.image.height * 3)) * 100;
  const toggle = (k) => setView({ ...view, [k]: !view[k] });
  return <div className="bench">
    <div className="benchleft">
      <Print frame={frame} image={made?.image ?? clean} before={made?.before} {...view} label={made ? 'Picture with a hidden secret' : 'Cover picture'} tools={made && !falling && <div className="row tools"><button aria-pressed={!!view.lens} onClick={() => toggle('lens')}>Magnifying glass</button><button aria-pressed={!!view.compare} onClick={() => toggle('compare')}>Before and after</button><button aria-pressed={!!view.loud} onClick={() => toggle('loud')}>Show the changed pixels</button></div>}><canvas ref={over} className="falling" hidden={!falling} aria-hidden="true" /></Print>
      {made && !falling ? <>
        <p className="note" role="status">The secret is inside. {share.toFixed(1)}% of the colour values moved, and none by more than 1 out of 255.</p>
        <div className="row">{!demo && <button className="go" onClick={() => writePng(made.image).then((b) => save(b, 'postcard.png'))}>Download picture</button>}<button onClick={onDevelop}>Test it in the tray</button><button onClick={onScan}>Scan it</button><button onClick={() => { setMade(null); setView({}); }}>Start again</button></div>{!demo && <small>Send it as a file or document. Chat apps shrink photos, and that destroys the secret.</small>}
        <Leave made={made} me={me} onLeft={onLeft} />
      </> : <fieldset className="covers" disabled={act.busy}><legend>Choose a cover</legend>{Object.entries(SCENES).map(([k, [name]]) => <button type="button" key={k} aria-pressed={recipe.scene === k} onClick={() => change({ scene: k, seed: recipe.scene === k ? newSeed() : recipe.seed, w: W, h: H })}>{name}</button>)}<FilePick id="drop-file" onFile={own}>Your own photo</FilePick><small>Click the same cover again to paint a new one.</small></fieldset>}
      {pick.message}
    </div>
    <form className="form" onSubmit={hide}><fieldset disabled={act.busy || !!made}>
      <div className="kinds" role="radiogroup" aria-label="What to hide">{[['text', 'Message'], ['photo', 'Photo'], ['map', 'Map']].map(([k, n]) => <button type="button" key={k} role="radio" aria-checked={f.kind === k} onClick={() => { setF({ ...f, kind: k }); setPhoto(null); }}>{n}</button>)}</div>
      {f.kind === 'photo' && <div className="payload">{photo && <img src={`data:image/jpeg;base64,${photo.b64}`} alt="The photo that will be hidden" />}<FilePick id="drop-secret-photo" onFile={secretPhoto}>{photo ? 'Choose another photo' : 'Choose the secret photo'}</FilePick><small>It is made very small, so it fits and stays invisible.</small></div>}
      {f.kind === 'map' && <MapPick home={me.sector} onPick={setPhoto} />}
      <Field label={f.kind === 'text' ? 'Secret message' : 'Note beside it'}><textarea id="drop-secret" required={f.kind === 'text'} maxLength={f.kind === 'text' ? 1400 : 120} value={f.text} onChange={set('text')} /></Field>
      <PasswordInput id="drop-pass" label="Passphrase" hint="Agree on it in person" autoComplete="off" value={f.pass} onChange={set('pass')} />
      <label className="check"><input id="drop-two" type="checkbox" checked={two} onChange={(e) => setTwo(e.target.checked)} /><span>Add a harmless message for a captor</span></label>
      {two && <div className="second"><Field label="Harmless message"><textarea id="drop-cover" required maxLength={600} value={f.cover} onChange={set('cover')} placeholder="Happy birthday! See you in spring." /></Field><PasswordInput id="drop-cover-pass" label="Passphrase for the harmless one" hint="If someone forces you, give them this one" autoComplete="off" value={f.cover2} onChange={set('cover2')} /></div>}
      <label className="check"><input id="drop-sign" type="checkbox" checked={sign} onChange={(e) => setSign(e.target.checked)} /><span>Sign it as {me.codename}</span></label>
      {act.message}<div><button className="go" disabled={act.busy || !clean}>{act.busy ? 'Hiding…' : 'Hide it in the picture'}</button></div>
    </fieldset></form>
  </div>;
}

function MapPick({ home, onPick }) {
  const names = Object.keys(CITIES), [city, setCity] = useState(CITIES[home] ? home : names[0]), [at, setAt] = useState(null), cv = useRef();
  useEffect(() => { paintCity(cv.current, city); setAt(null); onPick(null); }, [city]);
  const mark = async (e) => {
    const r = cv.current.getBoundingClientRect(), x = e.detail ? ((e.clientX - r.left) / r.width) * 1000 : 500, y = e.detail ? ((e.clientY - r.top) / r.height) * 620 : 310; setAt([x, y]);
    const o = document.createElement('canvas'), g = o.getContext('2d'); o.width = 420; o.height = 260; const vx = Math.max(0, Math.min(400, x - 300)), vy = Math.max(0, Math.min(248, y - 186)), k = cv.current.width / 1000, s = 0.7; g.drawImage(cv.current, vx * k, vy * k, 600 * k, 372 * k, 0, 0, 420, 260);
    g.fillStyle = '#ffeec8'; g.font = '600 15px "Saira Extra Condensed","Arial Narrow",sans-serif'; g.textAlign = 'center'; for (const [n, a, b] of CITIES[city].places) if (a > vx && a < vx + 600 && b > vy && b < vy + 372) g.fillText(n, (a - vx) * s, (b - vy) * s);
    g.strokeStyle = '#ff3b2a'; g.lineWidth = 6; const X = (x - vx) * s, Y = (y - vy) * s; g.beginPath(); g.moveTo(X - 11, Y - 11); g.lineTo(X + 11, Y + 11); g.moveTo(X + 11, Y - 11); g.lineTo(X - 11, Y + 11); g.stroke();
    onPick({ ...(await toJpeg(o, 4600, [380, 330, 280, 230, 180])), place: `${city}, near ${placeNear(city, x, y)}` });
  };
  return <div className="payload"><Field label="City"><select id="drop-city" value={city} onChange={(e) => setCity(e.target.value)}>{names.map((n) => <option key={n}>{n}</option>)}</select></Field><button type="button" className="mappick" onClick={mark} aria-label={`Map of ${city}. Click to mark the place.`}><canvas ref={cv} />{at && <i style={{ left: `${at[0] / 10}%`, top: `${at[1] / 6.2}%` }}>✕</i>}</button><small role="status">{at ? `Marked near ${placeNear(city, ...at)}. Click again to move it.` : 'Click the map to mark the place.'}</small></div>;
}

/* EXTRA 18: leave the finished picture in a city for one agent */
function Leave({ made, me, onLeft }) {
  const people = useLoad('/contacts'), [f, setF] = useState({ to: '', sector: CITIES[me.sector] ? me.sector : 'Istanbul', place: 0, hours: 24, note: '', once: true }), [done, setDone] = useState(null), act = useAction();
  const bind = (k) => ({ id: `leave-${k}`, value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value, ...(k === 'sector' && { place: 0 }) }) });
  if (done) return <p className="note" role="status">Left at {done.place} in {done.city} for {done.name}. Tell them the passphrase in person, never in a message.</p>;
  return <form className="form leave" onSubmit={(e) => { e.preventDefault(); act.run(async () => { await api.post('/drops', { ...f, place: +f.place, hours: +f.hours, cover: made.recipe, film: filmToText(made.film) }); setDone({ name: people.data.find((p) => p.id === f.to).codename, city: f.sector, place: CITIES[f.sector].places[f.place][0] }); onLeft(); }); }}>
    <h2>Leave it for an agent</h2>
    <div className="pair"><Field label="Who collects it"><select required {...bind('to')}><option value="">Choose an agent</option>{(people.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.codename}, {p.sector}</option>)}</select></Field><Field label="It waits for"><select {...bind('hours')}><option value={1}>1 hour</option><option value={6}>6 hours</option><option value={24}>1 day</option><option value={72}>3 days</option></select></Field></div>
    <div className="pair"><Field label="City"><select {...bind('sector')}>{Object.keys(CITIES).map((c) => <option key={c}>{c}</option>)}</select></Field><Field label="Place"><select {...bind('place')}>{CITIES[f.sector].places.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select></Field></div>
    <Field label="Short note" hint="Do not write the passphrase here"><input autoComplete="off" maxLength={140} {...bind('note')} /></Field>
    <label className="check"><input id="leave-once" type="checkbox" checked={f.once} onChange={(e) => setF({ ...f, once: e.target.checked })} /><span>Wipe it from the server as soon as it is collected</span></label>
    {act.message}<div><button className="go" disabled={act.busy}>{act.busy ? 'Leaving it…' : 'Leave the picture'}</button></div>
  </form>;
}

function Develop({ tray, setTray, made, onBurned }) {
  const cv = useRef(), [pass, setPass] = useState(''), [state, setState] = useState(tray ? 'rising' : 'empty'), [found, setFound] = useState(null), act = useAction(), open = useAction(), [lens, setLens] = useState(false), [until, setUntil] = useState(0), now = useNow(500), live = useRef(true), drop = tray?.drop;
  useEffect(() => { live.current = true; if (tray) appear(cv.current, tray.image).then(() => live.current && setState('ready')); return () => { live.current = false; }; }, []);
  const file = (x) => open.run(async () => setTray({ image: await openPicture(x), n: Date.now() }));
  const read = (e) => { e.preventDefault(); act.run(async () => {
    setFound(null); setState('working'); await new Promise((r) => setTimeout(r, 120)); const { data, width: w, height: h } = tray.image, t = localTrace('Image drop, reading');
    try {
      const old = readOldWay(data);
      if (old) { let text; try { text = unwrapWithPassphrase(JSON.parse(fromUtf8(old)), pass); } catch { throw new Error('This picture was made the old way and carries a message, but the passphrase is wrong.'); } setFound({ info: { k: 'text', t: text }, sign: { none: true } }); return; }
      const got = reveal(data, w, h, pass, t.trace); await new Promise((r) => setTimeout(r, isStill() ? 0 : 900));
      if (!got) throw new Error('Nothing appeared. Either the passphrase is wrong, or this picture has no secret. Nobody can tell which.');
      let sign = { none: true }; if (got.info.s) { const v = await api.post('/drops/verify', { digest: digestOf(got.info, got.bin), sig: got.info.s }); sign = { ok: v.ok, by: v.by }; }
      setFound({ ...got, sign, same: samePicture(got.info.f ?? '', fingerprint(data, w, h)) }); scanned(); if (drop?.once) setUntil(Date.now() + 90e3);
    } finally { t.done(); if (live.current) setState('ready'); }
  }); };
  const burn = async () => { if (state === 'burning' || state === 'ash') return; setUntil(0); setLens(false); setState('burning'); await breathe(); cv.current?.scrollIntoView({ block: 'center', behavior: isStill() ? 'auto' : 'smooth' }); if (drop && !drop.once) await api.del(`/drops/${drop.id}`).catch(() => {}); const paper = document.querySelector('.emerged'); paper?.classList.add('scorch'); await burnPhoto(cv.current, tray.image); if (!live.current) return; setFound(null); setState('ash'); onBurned(); };
  useEffect(() => { if (until && now >= until) burn(); }, [until && now >= until]);
  const sources = <div className="row"><FilePick id="tray-file" accept="image/png,image/*" onFile={file}>Open a picture file</FilePick>{made && <button onClick={() => setTray({ image: made.image, n: Date.now() })}>Use the picture I just made</button>}</div>;
  if (!tray) return <div className="bench solo"><div className="tray"><div className="bath"><p>The tray is empty.</p></div></div><div className="form"><h2>Put a picture in the tray</h2><p>Collect one from the string above, or open a PNG picture that you received.</p>{open.message}{sources}</div></div>;
  return <div className="bench">
    <div className="benchleft"><div className={`tray is-${state}`}><div className="bath"><i className="ripple" /><i className="ripple two" /><div className="wet">{lens && state === 'ready' ? <Print image={tray.image} lens label="Developed picture" /> : <canvas ref={(el) => { cv.current = el; if (el && !el.dataset.drawn && state !== 'rising') { el.width = tray.image.width; el.height = tray.image.height; el.getContext('2d').putImageData(tray.image, 0, 0); } if (el) el.dataset.drawn = 1; }} role="img" aria-label="Picture in the tray" />}</div>{state === 'ash' && <p className="ashes">Only ash is left.{drop ? ' The server copy is erased too.' : ' This screen has forgotten it. A file on your computer is still there.'}</p>}</div></div>
      {state === 'ready' && <div className="row tools"><button aria-pressed={lens} onClick={() => setLens(!lens)}>Magnifying glass</button><Hold className="burnit" ms={900} onDone={burn}>Hold to burn it</Hold></div>}
      {until > 0 && <p className="error" role="status">This picture burns in {clock(until - now)}.</p>}</div>
    <div className="benchright">
      {state === 'ash' ? <div className="form"><h2>Destroyed</h2><p>Put another picture in the tray when you are ready.</p>{sources}{open.message}</div> : <>
        <form className="form" onSubmit={read}>{drop ? <><h2>From {drop.from}</h2><p>Found at {drop.place} in {drop.sector}. The seal of the drop is valid.</p>{drop.note && <p>Note: {drop.note}</p>}{drop.once && !until && <p className="muted">This is the only copy. It is gone when you leave this page.</p>}</> : <h2>Bring out the secret</h2>}
          <PasswordInput id="tray-pass" label="Passphrase" autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} />{act.message}<div><button className="go" disabled={state !== 'ready'}>{state === 'working' ? 'Developing…' : 'Develop'}</button></div></form>
        {found && <Secret found={found} />}{!drop && <>{sources}{open.message}</>}</>}
    </div></div>;
}

/* The message comes out of the wet paper, word by word. */
function Secret({ found: { info, bin, sign, same } }) {
  const words = info.t.split(/(\s+)/);
  return <article className="paper emerged" aria-live="polite">
    {info.k !== 'text' && <img className="rise" src={urlOf(bin)} alt={info.k === 'map' ? 'Hidden map with a marked place' : 'Hidden photo'} />}
    {info.p && <strong>{info.p}</strong>}
    {info.t && <p className="body" aria-label={info.t}><span aria-hidden="true">{words.map((x, i) => (x.trim() ? <span key={i} style={{ '--w': `${0.3 + ((i * 7919) % 23) / 11}s` }}>{x}</span> : x))}</span></p>}
    <small className={`seal3 ${sign.ok ? 'good' : sign.none ? '' : 'bad'}`}>{sign.none ? 'Not signed. Nobody can say who made it.' : !sign.ok ? 'The signature is wrong. Do not trust this message.' : `Signed by ${sign.by}. The message is exactly as they wrote it.${same ? '' : ' But the picture around it was changed.'}`}</small>
  </article>;
}

/* EXTRA 19: the scanner plays the enemy. It gets only the picture, no passphrase. */
function Scanner({ made }) {
  const [pic, setPic] = useState(null), [result, setResult] = useState(null), [going, setGoing] = useState(false), over = useRef(), act = useAction(), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const TEXT = 'The courier leaves on the ninth. Wait at the harbour, berth four, after two in the morning. '.repeat(9);
  const load = (name, make) => act.run(async () => { setResult(null); setPic(null); await breathe(); const image = await make(); setPic({ name, image }); await breathe(); await breathe(); await scan(image); });
  const scene = () => paintCover({ scene: 'harbour', seed: 4107, w: W, h: H });
  const scan = async (im) => {
    setGoing(true); setResult(null); await breathe(); const r = scanPicture(im.data, im.width, im.height), c = over.current; if (!c) return; const g = c.getContext('2d'); c.width = 960; c.height = Math.round((960 * im.height) / im.width); const tw = c.width / r.cols, th = c.height / r.rows, ms = isStill() ? 1 : 2600;
    await new Promise((done) => { let t0; const f = (now) => { t0 ??= now; const t = Math.min(1, (now - t0) / ms), y = t * c.height; g.clearRect(0, 0, c.width, c.height); r.tiles.forEach((v, i) => { const a = i % r.cols, b = Math.floor(i / r.cols); if ((b + 1) * th > y) return; const hot = r.bands[b] > 0.12 || (r.marker && b === 0); g.fillStyle = hot ? `rgba(255,52,34,${0.32 + Math.min(0.45, v)})` : 'rgba(110,255,190,.05)'; g.fillRect(a * tw + 1, b * th + 1, tw - 2, th - 2); }); if (t < 1) { const s = g.createLinearGradient(0, y - 60, 0, y); s.addColorStop(0, 'transparent'); s.addColorStop(1, 'rgba(120,255,200,.4)'); g.fillStyle = s; g.fillRect(0, y - 60, c.width, 60); g.fillStyle = '#d6ffee'; g.fillRect(0, y - 2, c.width, 3); if (live.current) requestAnimationFrame(f); else done(); } else done(); }; requestAnimationFrame(f); setTimeout(done, ms + 2500); });
    if (!live.current) return; scanned(); setGoing(false); setResult(r);
  };
  const busy = act.busy || going;
  return <div className="bench">
    <div className="benchleft"><div className="scanbox"><Print image={pic?.image} label={pic ? pic.name : 'No picture yet'}><canvas ref={over} className="falling" aria-hidden="true" /></Print>{!pic && <p className="muted">Choose a picture to scan.</p>}</div>
      {result && <div className={`verdict ${result.found ? 'caught' : ''}`} role="status"><strong>{result.found ? 'Hidden data found' : 'Nothing found'}</strong><p>{result.found ? 'The enemy knows that this picture carries something. The red areas were changed.' : 'The enemy sees an ordinary picture. This is not proof that a picture is clean.'}</p></div>}</div>
    <div className="benchright"><div className="form"><h2>What the enemy sees</h2><p>The scanner gets only the picture. It looks for the traces that hiding tools leave behind.</p>
      <div className="options3"><button disabled={busy} onClick={() => load('Clean picture', scene)}>Clean picture</button><button disabled={busy} onClick={() => load('Simple hiding tool', async () => { const im = await scene(); hideOldWay(im.data, utf8(JSON.stringify(wrapWithPassphrase(TEXT, 'scanner-test')))); return im; })}>Same picture, simple hiding tool</button><button disabled={busy} onClick={() => load('ShadowNet', async () => { const im = await scene(); develop(im.data, expose([{ content: pack({ k: 'text', t: TEXT }), pass: 'scanner-test' }], im.width, im.height)); return im; })}>Same picture, hidden by ShadowNet</button>{made && <button disabled={busy} onClick={() => load('My picture', async () => made.image)}>The picture I just made</button>}<FilePick id="scan-file" onFile={(x) => load('Your file', () => openPicture(x))}>Open a picture file</FilePick></div>{act.message}
      {pic && <p>Scanning: <strong>{pic.name}</strong></p>}
      {result && <dl className="meta"><dt>Marker of a known tool</dt><dd>{result.marker ? 'Found' : 'None'}</dd><dt>Disturbance (Sample Pair Analysis)</dt><dd>{result.worst.toFixed(3)}, alarm above 0.120</dd></dl>}
      <small>Both examples hide the same long message. Simple tools overwrite the lowest bits from the top down, and this disturbs the balance between neighbour pixels. ShadowNet moves values by 1 up or down at scattered places. Stronger tests exist, so keep messages short.</small></div></div>
  </div>;
}
