/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  FEATURE 2 (continued)  ·  THE DECOY DESK                                ║
   ║  Data for the boring freight website that a captor sees. Nothing here    ║
   ║  touches real records. The same day always shows the same numbers.       ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
const PORTS = ['Chittagong', 'Colombo', 'Singapore', 'Mongla', 'Yangon', 'Chennai'];
const GOODS = ['Jute sacks', 'Ceramic tile', 'Cotton yarn', 'Dried tea', 'Bicycle parts', 'Printer paper', 'Rubber sheet', 'Glass jars'];
const SKY = ['Light rain', 'Cloudy', 'Hazy sun', 'Clear', 'Thunder late', 'Morning fog'];

export function desk() {
  const day = Math.floor(Date.now() / 86400e3);
  const pick = (list, n) => list[(day * 7 + n * 5) % list.length];
  return {
    weather: PORTS.map((port, i) => ({ port, sky: pick(SKY, i), high: 24 + ((day + i * 3) % 9), wind: 8 + ((day * 3 + i * 7) % 19) })),
    shipments: Array.from({ length: 9 }, (_, i) => ({ ref: `MF-${40210 + ((day * 13 + i * 37) % 9000)}`, goods: pick(GOODS, i), from: PORTS[i % 6], to: PORTS[(i + 2 + (day % 3)) % 6], tons: 12 + ((day + i * 11) % 60), state: ['At sea', 'In customs', 'Loaded', 'Delivered'][(day + i) % 4] })),
  };
}
