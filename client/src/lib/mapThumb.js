// EXTRA 21: small pictures of the city maps, painted once and then remembered.
import { paintCity } from './cities.js';
const seen = new Map();
export function mapPicture(city) {
  if (!seen.has(city)) { const big = document.createElement('canvas'); paintCity(big, city); const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 620; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, 1000, 620); seen.set(city, cv); }
  return seen.get(city);
}
export const drawMap = (cv, city) => { if (!cv) return; cv.width = 1000; cv.height = 620; cv.getContext('2d').drawImage(mapPicture(city), 0, 0); };
