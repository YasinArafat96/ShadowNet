// A tiny router with the same interface as the parts of Express we use, so the
// real server code can run inside a browser worker for the showcase.
function Router() {
  const stack = [];
  const flat = (a) => a.flat(9);
  const add = (method, path, fns) => { for (const fn of flat(fns)) stack.push({ method, path, fn }); };
  const app = (req, res, done) => {
    let i = 0;
    if (req.url.includes('?')) { const [path, q] = req.url.split('?'); req.url = path; req.query = Object.fromEntries(new URLSearchParams(q)); }
    const base = req.url;
    const next = async (err) => {
      req.url = base;
      const l = stack[i++];
      if (!l) return done(err);
      if ((l.fn.length === 4) !== !!err) return next(err);
      if (l.method && l.method !== req.method) return next(err);
      if (l.method) {
        const a = l.path.split('/'), b = req.url.split('/'), p = {};
        if (a.length !== b.length || !a.every((s, k) => (s[0] === ':' ? ((p[s.slice(1)] = decodeURIComponent(b[k])), !!b[k]) : s === b[k]))) return next(err);
        req.params = p;
      } else if (l.path !== '/') {
        if (!(req.url + '/').startsWith(l.path + '/')) return next(err);
        req.url = req.url.slice(l.path.length) || '/';
      }
      let called = false;
      const go = (e) => { if (!called) { called = true; next(e); } };
      try { await (err ? l.fn(err, req, res, go) : l.fn(req, res, go)); } catch (e) { go(e); }
    };
    next();
  };
  app.use = (...a) => { const path = typeof a[0] === 'string' ? a.shift() : '/'; add(null, path, a); return app; };
  for (const m of ['get', 'post', 'put', 'delete']) app[m] = (path, ...f) => { add(m.toUpperCase(), path, f); return app; };
  return app;
}
const express = () => Router();
express.json = () => (req, res, next) => next();
export { Router };
export default express;
