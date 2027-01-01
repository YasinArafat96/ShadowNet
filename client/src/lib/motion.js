// Some computers ask websites to show less motion (Windows: Settings,
// Accessibility, Visual effects, Animation effects). We follow that, but the
// person can turn our animations on, and the choice is remembered.
const KEY = 'shadownet.motion';
let choice = null;
try { choice = localStorage.getItem(KEY); } catch { /* private window */ }
const asked = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const isStill = () => (choice ? choice === 'less' : asked());
export const mustAsk = () => asked() && !choice;
export const applyMotion = () => document.documentElement.toggleAttribute('data-still', isStill());
export function setMotion(v) { choice = v; try { localStorage.setItem(KEY, v); } catch { /* keep it in memory */ } applyMotion(); }
