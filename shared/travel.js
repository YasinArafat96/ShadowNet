// EXTRA 20: airports, planes and seats. The server and the browser use the same
// rules, so the browser cannot invent a seat, a distance or a price.
import { SECTORS } from './sectors.js';

const CODES = 'Dhaka DAC|Istanbul IST|Lisbon LIS|Reykjavik KEF|Nairobi NBO|Singapore SIN|Tokyo HND|Vancouver YVR|Bogota BOG|Sydney SYD|Berlin BER|Cairo CAI|London LHR|Paris CDG|Madrid MAD|Rome FCO|Moscow SVO|Vienna VIE|Stockholm ARN|Athens ATH|Amsterdam AMS|New York JFK|Washington IAD|Los Angeles LAX|San Francisco SFO|Chicago ORD|Miami MIA|Toronto YYZ|Mexico City MEX|Rio de Janeiro GIG|São Paulo GRU|Buenos Aires EZE|Lima LIM|Santiago SCL|Lagos LOS|Johannesburg JNB|Cape Town CPT|Casablanca CMN|Addis Ababa ADD|Dubai DXB|Riyadh RUH|Tehran IKA|Karachi KHI|Delhi DEL|Mumbai BOM|Kolkata CCU|Kathmandu KTM|Colombo CMB|Beijing PEK|Shanghai PVG|Hong Kong HKG|Seoul ICN|Bangkok BKK|Jakarta CGK|Manila MNL|Hanoi HAN|Kuala Lumpur KUL|Melbourne MEL|Auckland AKL';
export const AIRPORT = Object.fromEntries(CODES.split('|').map((x) => [x.slice(0, -4), x.slice(-3)]));
export const CAPITALS = new Set('Dhaka|Lisbon|Reykjavik|Nairobi|Singapore|Tokyo|Bogota|Berlin|Cairo|London|Paris|Madrid|Rome|Moscow|Vienna|Stockholm|Athens|Amsterdam|Washington|Mexico City|Buenos Aires|Lima|Santiago|Addis Ababa|Riyadh|Tehran|Delhi|Kathmandu|Beijing|Seoul|Bangkok|Jakarta|Manila|Hanoi|Kuala Lumpur'.split('|'));

export const WAYS = {
  economy: { name: 'Economy', text: 'Disappear in the crowd', rows: [21, 27], seats: 'ABC DEF', full: 0.5, base: 60, rate: 0.09, speed: 870, line: 'SN' },
  business: { name: 'Business', text: 'A quiet cabin and a flat bed', rows: [2, 6], seats: 'A C D F', full: 0.4, base: 240, rate: 0.34, speed: 870, line: 'SN' },
  jet: { name: 'Private jet', text: 'No queue and no passenger list', rows: [1, 4], seats: 'A B', full: 0, base: 4200, rate: 2.9, speed: 960, line: 'XR' },
  cargo: { name: 'Cargo hold', text: 'Between the crates. Nobody knows', rows: null, seats: '', full: 0, base: 0, rate: 0, speed: 760, line: 'FT' },
};
export const MEALS = ['Standard', 'Halal', 'Vegetarian', 'Nothing'];
const rad = (d) => (d * Math.PI) / 180;
export function distance(from, to) { const [a, b] = SECTORS[from].map(rad), [c, d] = SECTORS[to].map(rad); return Math.round(12742 * Math.asin(Math.sqrt(Math.sin((c - a) / 2) ** 2 + Math.cos(a) * Math.cos(c) * Math.sin((d - b) / 2) ** 2))); }
export const minutes = (km, way) => Math.round(25 + (km / WAYS[way].speed) * 60);
export const fare = (km, way) => Math.round((WAYS[way].base + km * WAYS[way].rate) / 5) * 5;
export const flightMs = (km) => Math.round(11000 + Math.min(1, km / 18000) * 7000); // how long the animation is

// Which seats are already sold. The same flight always gives the same answer.
const mix = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
export function cabin(from, to, way) {
  const w = WAYS[way]; if (!w.rows) return [];
  return Array.from({ length: w.rows[1] - w.rows[0] + 1 }, (_, i) => Array.from(w.seats, (s) => (s === ' ' ? null : { id: `${w.rows[0] + i}${s}`, sold: mix(`${from}${to}${way}${i}${s}`) < w.full })));
}
export function seatKind(way, id) { const letters = WAYS[way].seats, s = id.slice(-1), i = letters.indexOf(s); return i === 0 || i === letters.length - 1 ? 'Window' : way === 'jet' ? 'Window' : letters[i - 1] === ' ' || letters[i + 1] === ' ' ? 'Aisle' : 'Middle'; }
