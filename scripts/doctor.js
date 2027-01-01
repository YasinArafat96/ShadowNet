// npm run doctor: checks this computer and says in plain words what is wrong.
import { existsSync } from 'node:fs';
const ok = (t) => console.log(`  OK      ${t}`), bad = (t, fix) => { console.log(`  PROBLEM ${t}\n          Fix: ${fix}`); process.exitCode = 1; };
console.log('\nShadowNet check\n');
const [major, minor] = process.versions.node.split('.').map(Number);
major > 20 || (major === 20 && minor >= 19) ? ok(`Node.js ${process.versions.node}`) : bad(`Node.js ${process.versions.node} is too old`, 'install Node.js 22 LTS from nodejs.org');
if (!existsSync('node_modules/mongoose')) { bad('The packages are not installed', 'run: npm install'); process.exit(); }
if (!existsSync('.env')) { bad('There is no .env file', 'run: npm run setup'); process.exit(); }
await import('dotenv/config');
const mongoose = (await import('mongoose')).default, { config } = await import('../server/src/config.js');
ok('.env file with secrets');
try {
  await mongoose.connect(config.mongo, { serverSelectionTimeoutMS: 4000 });
  ok(`MongoDB answers at ${config.mongo}`);
  // Write one nested record through the vault and read it back. The HMAC must match.
  const { Setting, User } = await import('../server/src/models.js'), { get, put } = await import('../server/src/vault.js');
  await put(Setting, { _id: 'doctor', posture: { a: [1, null, { b: 'ঢাকা', c: 1.5 }], d: '' }, at: Date.now(), by: null });
  await get(Setting, 'doctor'); await Setting.deleteOne({ _id: 'doctor' });
  ok('Records keep their HMAC tag after saving and loading');
  const n = await User.countDocuments({}); n ? ok(`${n} accounts in the database`) : bad('The database has no accounts yet', 'run: npm run seed:demo');
} catch (e) { e.tamper ? bad('A saved record came back changed', 'send this message to the developer') : bad(`MongoDB: ${e.message}`, 'start MongoDB (Windows: Services, MongoDB Server, Start)'); }
if (!config.gmailPass) bad('Gmail is not set up, so codes are printed in the server window', 'put your app password after GMAIL_APP_PASSWORD= in .env');
else try { const nm = (await import('nodemailer')).default; await nm.createTransport({ service: 'gmail', auth: { user: config.gmailUser, pass: config.gmailPass } }).verify(); ok(`Gmail accepts the app password of ${config.gmailUser}`); } catch (e) { bad(`Gmail: ${e.message.split('\n')[0]}`, 'make a new app password at myaccount.google.com/apppasswords and check for missing letters'); }
await mongoose.disconnect(); console.log('');
