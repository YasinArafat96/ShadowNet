// EXTRA 11, browser half: draws the chosen picture again at a small size.
// Drawing it again also removes hidden data such as the GPS position.
export async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try { img.src = url; await img.decode(); } catch { throw new Error('This file is not a picture that the browser can open.'); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  for (let side = 480; side >= 160; side -= 80) {
    const k = Math.min(1, side / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, img.width * k); cv.height = Math.max(1, img.height * k);
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
    for (const q of [0.7, 0.55, 0.4]) { const b64 = cv.toDataURL('image/jpeg', q).split(',')[1]; if (b64.length * 0.75 < 15000) return b64; }
  }
  throw new Error('This picture could not be made small enough.');
}
export const photoUrl = (b64) => `data:image/jpeg;base64,${b64}`;
