// Runs changes one after another, so two readers can never both be "the last
// read" of a burn-after-reading dispatch, and rotation never clashes with an edit.
let tail = Promise.resolve();
export function serial(fn) {
  const run = tail.then(fn);
  tail = run.catch(() => {});
  return run;
}
export const fail = (status, message) => Object.assign(new Error(message), { status });
