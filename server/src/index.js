import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

const { config } = await import('./config.js');
const { createApp, boot } = await import('./app.js');

await mongoose.connect(config.mongo, { serverSelectionTimeoutMS: 5000 }).catch((e) => {
  console.error(`\nMongoDB is not reachable at ${config.mongo}\nStart MongoDB and try again.\n(${e.message})\n`);
  process.exit(1);
});
await boot();

const app = createApp();
// After "npm run build" this server also serves the finished website.
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.listen(config.port, '127.0.0.1', () => {
  console.log(`\n  ShadowNet server is running on http://localhost:${config.port}`);
  console.log(`  Email codes: ${config.gmailUser && config.gmailPass ? 'sent from ' + config.gmailUser : 'NOT set up, codes are printed in this window'}\n`);
});
