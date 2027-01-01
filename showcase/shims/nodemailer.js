// Catches outgoing mail so the showcase and the tests can show the code.
export const outbox = [];
export default { createTransport: () => ({ sendMail: async (m) => { outbox.push(m); globalThis.onShadownetMail?.(m); } }) };
