/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  EXTRA 10  ·  CITY MISSIONS (opened by clicking a station on the globe)  ║
   ║  REQUIREMENT 7  ·  name, city, position, briefing and dates are ElGamal  ║
   ║  ciphertext. The city can still be searched, because the row also holds  ║
   ║  a keyed HMAC of the city name (a "blind index").                        ║
   ║  REQUIREMENT 11  ·  handlers plan missions. An operative reads the full  ║
   ║  briefing only for missions they lead ("need to know").                  ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import { CITIES } from '../../../shared/cities.js';
import { SECTORS } from '../../../shared/sectors.js';
import { randomHex } from '../../../shared/crypto/index.js';
import { record } from '../audit.js';
import * as kmm from '../kmm.js';
import { fail } from '../lock.js';
import { Mission, User } from '../models.js';
import { blindIndex, get, list, put } from '../vault.js';
import { people } from './dispatch.js';

const HOUR = 3600e3;
export const stateOf = (m, now = Date.now()) => (m.closedAt ? 'finished' : m.startsAt > now ? 'upcoming' : 'ongoing');
const seal = async (row, data, trace) => Object.assign(row, await kmm.elgSeal(kmm.SYSTEM, data, trace, 'mission'), { updatedAt: Date.now() });

export async function inCity(user, sector) {
  if (!SECTORS[sector]) throw fail(404, 'No such station.');
  const who = people(), handler = user.role === 'handler', out = [];
  for (const row of await list(Mission, { sectorIdx: blindIndex('sector', sector) })) {
    if (row._tampered) { out.push({ id: row._id, state: 'tampered' }); continue; }
    const m = await kmm.elgOpen(row.cipher, row.kid), lead = m.lead && await who(m.lead);
    // EXTRA 21: "sealed" means that the agent must first hear the briefing in the city.
    const cleared = handler || (m.lead === user._id && !m.sealed);
    out.push({ id: row._id, name: m.name, x: m.x, y: m.y, startsAt: m.startsAt, endsAt: m.endsAt, closedAt: m.closedAt, outcome: m.outcome, state: stateOf(m), lead: lead?.codename ?? (m.lead ? 'Unknown' : 'Nobody yet'), brief: cleared ? m.brief : null });
  }
  return out;
}

export async function plan(user, input, trace) {
  const name = String(input.name ?? '').trim().slice(0, 60), brief = String(input.brief ?? '').trim().slice(0, 1200), x = Math.round(+input.x), y = Math.round(+input.y), inHours = +input.inHours, hours = +input.hours;
  if (!name || !brief) throw fail(400, 'A mission needs a name and a briefing.');
  if (!SECTORS[input.sector]) throw fail(400, 'Choose a station first.');
  if (!(x >= 0 && x <= 1000 && y >= 0 && y <= 620)) throw fail(400, 'Choose a place on the map.');
  if (!(inHours >= 0 && inHours <= 720 && hours >= 1 && hours <= 720)) throw fail(400, 'Choose a start time and a length.');
  const offer = input.lead === 'offer', lead = offer ? null : await get(User, String(input.lead ?? ''));
  if (!offer && lead?.status !== 'active') throw fail(400, 'Choose who leads the mission.');
  const startsAt = Date.now() + inHours * HOUR;
  const row = { _id: randomHex(8), sectorIdx: blindIndex('sector', input.sector), createdBy: user._id, createdAt: Date.now(), open: offer };
  await seal(row, { name, brief, sector: input.sector, x, y, lead: lead?._id ?? null, startsAt, endsAt: startsAt + hours * HOUR, closedAt: null, outcome: null }, trace);
  await put(Mission, row, trace);
  await record('MISSION PLANNED', `Mission ${row._id.slice(0, 8)} was encrypted and placed on the map.`, { actor: user._id });
  return { id: row._id };
}

export async function change(user, id, { action, outcome }, trace) {
  const row = await get(Mission, id, trace);
  if (!row) throw fail(404, 'No such mission.');
  const m = await kmm.elgOpen(row.cipher, row.kid), state = stateOf(m);
  if (action === 'start' && state === 'upcoming') { m.endsAt -= m.startsAt - Date.now(); m.startsAt = Date.now(); }
  else if (action === 'finish' && state === 'ongoing') { m.closedAt = Date.now(); m.outcome = outcome === 'failed' ? 'failed' : 'success'; }
  else throw fail(409, 'This mission has already moved on. Open the map again.');
  await seal(row, m, trace);
  await put(Mission, row, trace);
  await record(action === 'start' ? 'MISSION STARTED' : 'MISSION CLOSED', `Mission ${id.slice(0, 8)} changed by a handler.`, { actor: user._id });
}

// Sample missions: [city, name, lead, x, y, starts in hours, length, closed hours ago, outcome, briefing]
export async function seedMissions(id, controlId) {
  const S = [
    ['Dhaka', 'Paper Kite', 'control', 395, 300, -190, 40, 150, 'success', 'Collect the drive from the bookshop on the corner. The owner asks for a poem, you answer with a price.'],
    ['Dhaka', 'Monsoon Gate', 'juniper', 560, 180, -9, 60, 0, null, 'Watch the lake road embassy car. Note every stop. Do not follow it across the bridge.'],
    ['Dhaka', 'River Lamp', 'control', 440, 470, 30, 12, 0, null, 'Meet the boatman at the old river terminal after the last launch leaves.'],
    ['Istanbul', 'Red Guidebook', 'raven', 330, 345, -80, 24, 58, 'success', 'Make contact inside the covered bazaar and leave with the red guidebook.'],
    ['Istanbul', 'Two Shores', 'raven', 600, 330, -5, 48, 0, null, 'Ride the ferry until the buyer changes seats twice. Then hand over the empty case.'],
    ['Istanbul', 'Quiet Tower', 'orchid', 400, 230, 52, 10, 0, null, 'Install the receiver on the hotel roof. You have forty minutes between patrols.'],
    ['Lisbon', 'Salt Harbour', 'kestrel', 640, 400, -14, 72, 0, null, 'Hold the case at the east marina until the pilot gives the signal.'],
    ['Lisbon', 'Blue Tile', 'kestrel', 230, 420, -260, 30, 220, 'failed', 'Copy the visitor list at the monastery. Cancelled on site, the guard had been changed.'],
    ['Lisbon', 'Late Tram', 'raven', 480, 330, 20, 6, 0, null, 'Board the last tram uphill. Your contact sits behind the driver.'],
    ['Singapore', 'Glass Garden', 'orchid', 560, 420, -120, 20, 96, 'success', 'Photograph the meeting from the garden bridge.'],
    ['Singapore', 'Container Nine', 'orchid', 250, 330, -3, 36, 0, null, 'Mark container nine before it leaves the western terminal.'],
    ['Singapore', 'Early Flight', 'juniper', 830, 300, 75, 8, 0, null, 'Meet the courier at the airport and change bags at the third pillar.'],
    ['Reykjavik', 'Cold Signal', 'basalt', 610, 330, -30, 90, 0, null, 'Keep the relay alive until extraction. Move every six hours.'],
    ['Reykjavik', 'Harbour Exit', 'kestrel', 330, 200, 9, 5, 0, null, 'Bring Basalt out by fishing boat from the old harbour.'],
    ['Reykjavik', 'White Hut', 'basalt', 760, 420, -400, 60, 330, 'success', 'Set up the weather hut as a listening post.'],
    ['Nairobi', 'Tea Warehouse', 'juniper', 650, 300, -60, 24, 40, 'success', 'Receive the parcel at loading bay four.'],
    ['Nairobi', 'Long Grass', 'juniper', 480, 500, -2, 30, 0, null, 'Follow the survey truck along the park fence and record the plate numbers.'],
    ['Nairobi', 'Second Courier', 'orchid', 340, 210, 100, 12, 0, null, 'Test the new courier with an empty envelope.'],
    ['Tokyo', 'Paper Crane', 'orchid', 610, 230, -150, 20, 130, 'success', 'Leave the crane on the temple step.'],
    ['Tokyo', 'Neon Rain', 'raven', 290, 250, 48, 14, 0, null, 'Find the arcade owner who repairs cipher machines.'],
  ];
  // Every other city gets up to three missions, put together from these lists.
  const first = ['Silver', 'Hollow', 'Winter', 'Crimson', 'Silent', 'Copper', 'Broken', 'Velvet', 'Northern', 'Marble', 'Amber', 'Burning', 'Distant', 'Iron', 'Hidden', 'Golden', 'Second'], last = ['Lantern', 'Anchor', 'Mirror', 'Orchard', 'Signal', 'Ladder', 'Compass', 'Curtain', 'Falcon', 'Letter', 'Window', 'Harvest', 'Engine'];
  const now3 = ['Watch the safehouse near PLACE and note every visitor.', 'Follow the courier from PLACE. Change cars twice.', 'Keep the listening post in PLACE running until the relief team arrives.'], soon = ['Meet the contact in PLACE. He will carry a folded newspaper.', 'Collect the parcel left for us in PLACE after dark.', 'Move the archive out of PLACE before the inspection.'], done = ['Photograph the meeting in PLACE without being seen.', 'Return the borrowed identity papers to PLACE.', 'Remove our receiver from the roof in PLACE.'];
  const leads = ['raven', 'kestrel', 'orchid', 'juniper', 'basalt'], used = new Set(S.map((m) => m[0]));
  Object.keys(CITIES).filter((c) => !used.has(c)).forEach((c, i) => {
    const spot = (k) => CITIES[c].places[(i + k * 3) % CITIES[c].places.length], name = (k) => `${first[(i * 3 + k * 7) % 17]} ${last[(i * 5 + k * 4) % 13]}`, add = (k, start, hours, ago, outcome, text) => { const [p, x, y] = spot(k); S.push([c, name(k), leads[(i + k) % 5], x, y - 22, start, hours, ago, outcome, text[(i + k) % 3].replace('PLACE', p)]); };
    if (i % 4 !== 3) add(0, -(2 + (i % 9) * 3), 40 + (i % 5) * 12, 0, null, now3);
    add(1, 6 + ((i * 13) % 150), 10, 0, null, soon);
    if (i % 5 !== 4) add(2, -(100 + i * 5), 30, 60 + i * 4, i % 6 === 2 ? 'failed' : 'success', done);
  });
  const now = Date.now(), ids = {};
  for (const [sector, name, lead, x, y, start, hours, ago, outcome, brief] of S) {
    const row = { _id: randomHex(8), sectorIdx: blindIndex('sector', sector), createdBy: controlId, createdAt: now };
    const startsAt = now + start * HOUR;
    await seal(row, { name, brief, sector, x, y, lead: id[lead] ?? controlId, startsAt, endsAt: startsAt + hours * HOUR, closedAt: ago ? now - ago * HOUR : null, outcome });
    await put(Mission, row);
    ids[name] = row._id;
  }
  return ids;
}
