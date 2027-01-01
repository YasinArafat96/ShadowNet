// Builds the one-page showcase: node showcase/build.mjs <node_modules folder>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const mods = path.resolve(process.argv[2] ?? 'node_modules'), here = import.meta.dirname, root = path.join(here, '..');
const { build } = createRequire(mods + '/x.js')('esbuild');
const C = await import('../shared/crypto/index.js');
let cache; try { cache = JSON.parse(readFileSync(here + '/keys.cache.json')); } catch {
  const primes = []; for (let i = 0; i < 9; i++) primes.push(C.rsaPrivToText((await C.rsaGenerate()).priv));
  const card = await C.rsaGenerate(), secret = C.rsaPrivToText(card.priv);
  cache = { primes, cardPub: C.rsaPubToJson(card.pub), copies: ['Nightfall-77', 'Daybreak-11'].map((p) => C.wrapWithPassphrase(secret, p)) };
  writeFileSync(here + '/keys.cache.json', JSON.stringify(cache));
}
const alias = { mongoose: here + '/shims/mongoose.js', nodemailer: here + '/shims/nodemailer.js', express: here + '/shims/express.js', react: mods + '/react', 'react-dom': mods + '/react-dom' };
const env = { MASTER_SECRET: 'showcase-only-secret-'.repeat(3), MASTER_SALT: '5a'.repeat(16), GMAIL_USER: 'showcase@example.com', GMAIL_APP_PASSWORD: 'x', LAB_MODE: 'true' };
const opts = { bundle: true, write: false, minify: false, format: 'iife', target: 'es2022', alias, jsx: 'automatic', charset: 'utf8', loader: { '.css': 'empty' } };
const server = await build({ ...opts, entryPoints: [here + '/worker.js'], define: { 'process.env': JSON.stringify(env), process: JSON.stringify({ env }), __PRIMES__: JSON.stringify(cache.primes), __CARD_PUB__: JSON.stringify(cache.cardPub) } });
const client = await build({ ...opts, entryPoints: [here + '/main.jsx'], define: { 'process.env.NODE_ENV': '"production"', __CARD_COPIES__: JSON.stringify(cache.copies) } });
const css = readFileSync(root + '/client/src/styles.css', 'utf8') + readFileSync(root + '/client/src/cinema.css', 'utf8') + `
.mailbox{position:fixed;z-index:60;inset-block-end:18px;inset-inline-start:18px;background:#fff;color:#1b1b1b;padding:16px 18px;display:flex;gap:18px;align-items:center;box-shadow:0 14px 40px #0009;max-width:calc(100vw - 32px)}.mailbox.high{inset-block-end:92px}.mailbox small{color:#555}.mailbox strong{display:block;font:700 34px/1.2 'Courier New',monospace;letter-spacing:.12em}.mailbox button{border-color:#999}@media(max-width:860px){.mailbox{inset-inline-end:18px;padding:10px 14px;justify-content:space-between}.mailbox strong+p{display:none}}`;
const fonts = readFileSync(root + '/client/index.html', 'utf8').match(/<link rel="stylesheet"[^>]*>/)[0];
const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
writeFileSync(here + '/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>ShadowNet</title>
<meta name="claude:search" content="Interactive showcase of ShadowNet, a spy-themed encrypted messaging platform. Sign in as a field operative or a handler, send burn-after-reading dispatches, trigger a duress decoy, and tamper with the database. Petrol operations-room look with a dotted globe and manila paper.">
<meta name="viewport" content="width=device-width,initial-scale=1">
${fonts}
<style>${css}</style></head>
<body><div id="root"><p style="padding:40px">Opening ShadowNet…</p></div>
<script type="text/plain" id="server-code">${safe(server.outputFiles[0].text)}</script>
<script>${safe(client.outputFiles[0].text)}</script></body></html>`);
console.log('showcase/index.html', Math.round((server.outputFiles[0].text.length + client.outputFiles[0].text.length) / 1024), 'KB');
