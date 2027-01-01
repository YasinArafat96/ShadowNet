// Sends requests to the Express server and passes the "_trace" steps to the
// Live Cryptographic Inspector (FEATURE 4).
let transport = async (method, path, body, headers) => {
  const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', ...headers }, credentials: 'same-origin', body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => ({ error: 'The server is not answering. Is it running?' })), expires: r.headers.get('X-Session-Expires') };
};
export const setTransport = (fn) => { transport = fn; };

const listeners = { trace: new Set(), expired: new Set(), clock: new Set() };
export const on = (event, fn) => { listeners[event].add(fn); return () => listeners[event].delete(fn); };
const emit = (event, value) => listeners[event].forEach((fn) => fn(value));

// Lets browser-side crypto (keycards, image drops) report to the same drawer.
export const localTrace = (label) => { const steps = []; return { trace: (alg, title, data = {}) => steps.push({ alg, title, data: Object.fromEntries(Object.entries(data).map(([k, v]) => { const s = typeof v === 'bigint' ? v.toString(16) : String(v); return [k, s.length > 220 ? `${s.slice(0, 200)}… (${s.length} digits)` : s]; })) }), done: () => emit('trace', { label, where: 'this browser', at: Date.now(), steps }) }; };

export async function call(method, path, body, { poll } = {}) {
  let r;
  try { r = await transport(method, path, body, { 'X-Shadownet': '1', ...(poll && { 'X-Poll': '1' }) }); } catch { throw new Error('The server is not answering. Is it running?'); }
  const { _trace, ...rest } = Array.isArray(r.body) ? {} : r.body ?? {};
  if (_trace?.length) emit('trace', { label: `${method} ${path.replace(/[0-9a-f]{16}/, '…')}`, where: 'server', at: Date.now(), steps: _trace });
  if (r.expires) emit('clock', +r.expires);
  if (r.status >= 400) {
    if (r.status === 401 && !path.startsWith('/auth/')) emit('expired', rest.error);
    throw Object.assign(new Error(rest.error ?? 'Request failed'), { status: r.status, tamper: rest.tamper });
  }
  return Array.isArray(r.body) ? r.body : rest;
}
export const api = { get: (p, o) => call('GET', p, undefined, o), post: (p, b = {}) => call('POST', p, b), put: (p, b) => call('PUT', p, b), del: (p) => call('DELETE', p) };
