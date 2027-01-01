// EXTRA 23: loads the official Google Maps JavaScript API, once, with the key
// from .env. Without a key the page uses simple Google map frames instead.
let loading = null, onRefused = () => {};
export const whenRefused = (fn) => { onRefused = fn; };
export function loadGoogle(key) {
  return (loading ??= new Promise((done, fail) => {
    const stop = (text) => { loading = null; fail(new Error(text)); }, timer = setTimeout(() => stop('Google Maps does not answer. Check your internet connection.'), 15000);
    window.gm_authFailure = () => onRefused(); // Google calls this when it does not accept the key
    window.shadownetMapsReady = async () => { clearTimeout(timer); const { maps } = window.google; try { await Promise.all(['maps', 'streetView', 'geocoding', 'core'].map((n) => maps.importLibrary?.(n))); done(maps); } catch (e) { stop('Google Maps could not start: ' + e.message); } };
    const s = document.createElement('script'); s.async = true; s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=quarterly&loading=async&callback=shadownetMapsReady`;
    s.onerror = () => { clearTimeout(timer); s.remove(); stop('Google Maps could not be loaded. Check your internet connection or your ad blocker.'); }; document.head.append(s);
  }));
}
// Frames that need no key.
export const mapFrame = (q, zoom) => `https://maps.google.com/maps?${new URLSearchParams({ q: typeof q === 'string' ? q : `${q.lat},${q.lng}`, t: 'k', z: zoom, hl: 'en', output: 'embed' })}`;
export const streetFrame = (p) => `https://maps.google.com/maps?${new URLSearchParams({ q: '', layer: 'c', cbll: `${p.lat},${p.lng}`, cbp: '11,0,0,0,0', hl: 'en', output: 'svembed' })}`;
// Official links that open Google Maps in a new tab.
export const outside = (p, street) => (street ? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p.lat},${p.lng}` : `https://www.google.com/maps/@?api=1&map_action=map&center=${p.lat},${p.lng}&zoom=18&basemap=satellite`);
