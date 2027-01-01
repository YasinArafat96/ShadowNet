// Fills an empty database with one handler and, for a demo, a small network.
import { register } from './services/auth.js';
import * as dispatch from './services/dispatch.js';
import * as contingency from './services/contingency.js';
import * as protocol from './services/protocol.js';
import * as transport from './services/transport.js';
import * as drops from './services/drops.js';
import { expose, filmToText, pack } from '../../shared/crypto/pixels.js';
import { seedMissions } from './services/mission.js';
import { setPosture } from './services/console.js';
import { ensureSystemKeys } from './kmm.js';
import { User } from './models.js';
import { SEED_PHOTO } from './seedPhoto.js';
import { get } from './vault.js';

// name+tag@gmail.com arrives in the same inbox, so every demo account can
// receive its code in one Gmail account.
const tagged = (email, tag) => email.replace('@', `+${tag}@`);

export async function seedHandler({ email, password, duress }) {
  await ensureSystemKeys();
  return register({ username: 'control', email, contact: 'Secure line 1', codename: 'Control', agencyContact: 'Head office', sector: 'Dhaka', password, duress }, undefined, { role: 'handler', status: 'active', dossier: { safehouse: 'Operations floor', extraction: 'ready', frequency: '4.625 MHz' } });
}

export const DEMO_PASSWORD = 'Nightfall-77', DEMO_DURESS = 'Daybreak-11';

export async function seedDemo(controlId, email, { cardPub } = {}) {
  const agents = [
    ['raven', 'Raven', 'Istanbul', 'green', 'ready', 'Flat above the clock repair shop, third bell', '7.440 MHz, Tuesdays'],
    ['kestrel', 'Kestrel', 'Lisbon', 'amber', 'standby', 'Boathouse at the east marina', '5.120 MHz, dusk'],
    ['orchid', 'Orchid', 'Singapore', 'green', 'ready', 'Room 9, orchid nursery office', '6.905 MHz, odd days'],
    ['basalt', 'Basalt', 'Reykjavik', 'crimson', 'compromised', 'Abandoned weather hut, north road', '3.330 MHz, hourly'],
    ['juniper', 'Juniper', 'Nairobi', 'green', 'standby', 'Tea warehouse, loading bay 4', '8.015 MHz, noon'],
  ];
  const id = {};
  for (const [username, codename, sector, threat, extraction, safehouse, frequency] of agents) {
    id[username] = await register({ username, email: tagged(email, username), contact: `Drop box ${username.length * 113}`, codename, agencyContact: 'Control', handler: 'control', sector, password: DEMO_PASSWORD, duress: DEMO_DURESS, cardPub: username === 'raven' ? cardPub : null }, undefined, { status: 'active', dossier: { threat, extraction, safehouse, frequency, notes: 'Routine posting.' } });
  }
  await register({ username: 'sparrow', email: tagged(email, 'sparrow'), contact: 'Drop box 12', codename: 'Sparrow', agencyContact: 'Orchid', handler: 'control', sector: 'Tokyo', password: DEMO_PASSWORD, duress: DEMO_DURESS });

  const u = async (name) => get(User, name === 'control' ? controlId : id[name]);
  const mission = await seedMissions(id, controlId);
  const send = async (name, d) => dispatch.create(await u(name), { theme: 'cargo', ...d });
  await send('juniper', { title: 'Courier changed the route', body: 'The courier now uses the coast road and arrives one day later. Expect the parcel at the tea warehouse on Thursday, not Wednesday. He carries a blue umbrella. The photo is from last night.', theme: 'itinerary', photo: SEED_PHOTO, missionId: mission['Second Courier'] });
  await send('orchid', { title: 'Nursery is clean again', body: 'I swept the office twice. No devices found. The nursery is safe to use for meetings after closing time.', theme: 'culinary' });
  await send('kestrel', { title: 'Boat leaves on the ninth', body: 'The harbour pilot will look away for twenty minutes from 02:10. Bring the case to the east marina. Leave your own phone at home.', essential: true, priority: 'urgent', missionId: mission['Salt Harbour'] });
  const boat = (await dispatch.feed(await u('control'))).dispatches.find((d) => d.title === 'Boat leaves on the ninth').id;
  await send('raven', { replyTo: boat, body: 'Understood. I can bring the case to Lisbon two days before. Who meets me at the station?' });
  await send('kestrel', { replyTo: boat, body: 'I will. Look for a grey coat and an open newspaper.' });
  await send('control', { replyTo: boat, body: 'Approved. No more messages about this before the ninth.' });
  await send('control', { title: 'New recognition phrase', body: 'From tonight the phrase is "The lighthouse closes early in winter". The correct answer is "Then we will walk by the river". Do not write it down.', essential: true, theme: 'itinerary' });
  await send('basalt', { title: 'Hut is being watched', body: 'Two men and a grey van since morning. I am moving tonight. Send extraction to the second location.', audience: 'handler', priority: 'flash', missionId: mission['Cold Signal'] });
  await send('control', { title: 'For Raven only', body: 'The buyer in Istanbul works for us. Protect him and tell nobody in the network. This message is gone after you close it.', audience: 'direct', recipientId: id.raven, maxReads: 1, essential: true, theme: 'culinary' });
  await send('orchid', { title: 'About the glass garden', body: 'Listen carefully. The man with the camera is not a tourist. He asked for you by name. Change your hotel tonight, and do not use the front door.', voice: { mask: 'baron', place: 'rain', pitch: 0.34, rate: 0.88 } });
  await send('raven', { title: 'Contact made at the bazaar', body: 'He gave the correct answer. The list is inside the spine of the red guidebook. I will pass it on through the image drop.', theme: 'cargo', missionId: mission['Two Shores'] });

  await contingency.save(await u('raven'), { letters: [{ to: 'handler', title: 'If I go dark', body: 'The guidebook is in locker 219 at the ferry terminal. The key is taped under the bench outside. Warn Kestrel first.' }, { to: id.kestrel, title: 'Take the case', body: 'Do not wait for me. Leave Lisbon on the first boat and trust nobody who says my name.' }], intervalMs: 24 * 3600e3, armed: true });
  await contingency.save(await u('basalt'), { letters: [{ to: 'handler', title: 'If I go dark', body: 'Do not send anyone to the hut. The records are buried twelve steps north of the door.' }], intervalMs: 3600e3, armed: true });
  await contingency.save(await u('kestrel'), { letters: [{ to: 'handler', title: 'The pilot', body: 'The harbour pilot has a daughter in Porto. Keep her safe. He helped us because of her.' }], intervalMs: 12 * 3600e3, armed: true });
  const DAY = 24 * 3600e3;
  const { id: pid } = await protocol.create(await u('control'), { type: 'standard', title: 'Broken Compass', reason: 'Our map of the network may have been copied. This order prepares for the worst.', order: 'Close every safehouse in the network. Move all operatives to the fallback stations before sunrise. Control goes silent for 48 hours.', holders: [controlId, id.raven, id.kestrel, id.orchid], k: 3, limitMs: 7 * DAY });
  await protocol.turn(await u('kestrel'), pid);
  await protocol.create(await u('control'), { type: 'urgent', title: 'Red Lantern', reason: 'A radio of ours was found. When this opens, we act within the hour.', order: 'Cut every radio on the 7 MHz band now. Burn the old code books. Use the numbers station until Friday.', holders: [id.raven, id.juniper, id.basalt], k: 3, windowMs: 60e3, limitMs: 3 * DAY });
  const { id: ask } = await protocol.create(await u('kestrel'), { type: 'standard', title: 'Move the Lisbon safehouse', reason: 'The boathouse was photographed twice this week. I want to move to the lighthouse before the ninth, but it costs us the marina view.', order: 'Approved. The new address is the keeper cottage, north side. The key is under the third stone. Kestrel moves on the eighth.', holders: [id.raven, id.orchid, id.juniper], k: 4, limitMs: 3 * DAY });
  await protocol.turn(await u('kestrel'), ask);
  for (const [from, to, days] of [['Vienna', 'Istanbul', 9], ['Lisbon', 'Vienna', 31], ['Cairo', 'Lisbon', 58]]) await transport.oldTrip(await u('raven'), from, to, days);
  // EXTRA 18: a picture is waiting for Raven. Real passphrase: blue-heron-42. The other one, sunny-days-7, shows a harmless text.
  const cover = { scene: 'harbour', seed: 4107, w: 800, h: 450 };
  const film = expose([{ content: pack({ k: 'text', t: 'The pilot agreed. The boat leaves berth 9 at 02:10, not berth 4. Trust only the man with the green lamp.' }), pass: 'blue-heron-42' }, { content: pack({ k: 'text', t: 'Happy birthday! The weather is lovely here. See you in spring.' }), pass: 'sunny-days-7' }], cover.w, cover.h);
  await drops.leave(await u('kestrel'), { to: id.raven, sector: 'Istanbul', place: 0, hours: 72, once: false, note: 'Demo passphrase: blue-heron-42', cover, film: filmToText(film) });
  await setPosture(await u('control'), 'green');
}
