// A small in-memory stand-in for the parts of Mongoose that ShadowNet uses.
// Used ONLY by the browser showcase and the automatic tests. The real project
// uses the real mongoose package and a real MongoDB server.
const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const test = (row, q) => Object.entries(q).every(([k, want]) => {
  const v = row[k];
  if (want && typeof want === 'object' && !Array.isArray(want)) return Object.entries(want).every(([op, x]) => {
    if (op === '$in') return x.some((i) => i === (v ?? null));
    if (op === '$gt') return v > x;
    if (op === '$lt') return v < x;
    if (op === '$lte') return v <= x;
    throw new Error('Shim: unknown operator ' + op);
  });
  return (v ?? null) === (want ?? null);
});
class Schema {
  static Types = { Mixed: 'Mixed' };
  constructor(shape) { this.shape = shape; this.unique = []; }
  index(keys, opts) { if (opts?.unique) this.unique.push(Object.keys(keys)[0]); }
}
const store = {};
function model(name, schema) {
  const rows = (store[name] = new Map());
  const query = (q, one) => {
    let sort = {}, max = Infinity;
    const run = async () => {
      const [key, dir] = Object.entries(sort)[0] ?? [];
      const out = [...rows.values()].filter((r) => test(r, q));
      if (key) out.sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * dir);
      return one ? copy(out[0]) ?? null : copy(out.slice(0, max));
    };
    const self = { sort: (s) => ((sort = s), self), limit: (n) => ((max = n), self), lean: () => self, then: (a, b) => run().then(a, b), catch: (f) => run().catch(f) };
    return self;
  };
  return {
    modelName: name,
    find: (q = {}) => query(q, false),
    findOne: (q = {}) => query(q, true),
    countDocuments: async (q = {}) => [...rows.values()].filter((r) => test(r, q)).length,
    replaceOne: async ({ _id }, row, { upsert } = {}) => {
      if (!rows.has(_id) && !upsert) return { matchedCount: 0 };
      for (const k of Object.keys(row)) if (!schema.shape[k]) throw new Error(`Shim: ${name}.${k} is not in the schema, real Mongoose would drop it`);
      for (const k of schema.unique) for (const r of rows.values()) if (r._id !== _id && r[k] === row[k]) throw new Error(`E11000 duplicate key ${name}.${k}`);
      rows.set(_id, copy(row));
      return { matchedCount: 1 };
    },
    deleteOne: async (q) => { for (const r of rows.values()) if (test(r, q)) { rows.delete(r._id); break; } },
    deleteMany: async (q) => { for (const r of [...rows.values()]) if (test(r, q)) rows.delete(r._id); },
  };
}
export { store };
export default { Schema, model, connect: async () => {}, disconnect: async () => {} };
