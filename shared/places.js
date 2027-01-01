// EXTRA 23: places that open with one click. [name, city, latitude, longitude]
export const PLACES = [
  ['Parliament House', 'Dhaka', 23.7605, 90.3785], ['Shapla Square', 'Dhaka', 23.7263, 90.4215], ['Galata Bridge', 'Istanbul', 41.0201, 28.9731], ['Times Square', 'New York', 40.758, -73.9855],
  ['Trafalgar Square', 'London', 51.508, -0.1281], ['Eiffel Tower', 'Paris', 48.8584, 2.2945], ['Shibuya Crossing', 'Tokyo', 35.6595, 139.7005], ['Colosseum', 'Rome', 41.8902, 12.4922],
  ['Burj Khalifa', 'Dubai', 25.1957, 55.2744], ['Marina Bay', 'Singapore', 1.2838, 103.8591], ['Brandenburg Gate', 'Berlin', 52.5163, 13.3777], ['Opera House', 'Sydney', -33.8578, 151.2142],
  ['Gateway of India', 'Mumbai', 18.922, 72.8347], ['Praça do Comércio', 'Lisbon', 38.7075, -9.1364], ['Las Vegas Strip', 'Las Vegas', 36.1147, -115.1728], ['Petronas Towers', 'Kuala Lumpur', 3.1579, 101.7116],
];
// Reads "23.76, 90.37" and also a link copied from Google Maps.
export function readPoint(text) {
  const m = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ?? text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) ?? text.match(/^\s*\(?(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\)?\s*$/);
  if (!m) return null; const lat = +m[1], lng = +m[2]; return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
