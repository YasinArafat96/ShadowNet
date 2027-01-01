// npm run seed        creates the handler account
// npm run seed:demo   creates the handler and a demo network
import 'dotenv/config';
import mongoose from 'mongoose';
const { config } = await import('./config.js');
const { seedHandler, seedDemo, DEMO_PASSWORD, DEMO_DURESS } = await import('./seed.js');
const { User } = await import('./models.js');

await mongoose.connect(config.mongo, { serverSelectionTimeoutMS: 5000 });
if (process.argv.includes('--fresh')) { await mongoose.connection.dropDatabase(); console.log('Old ShadowNet database removed.'); }
if (await User.countDocuments({})) { console.log('The database already has accounts. To start over, run: npm run reset'); process.exit(0); }

const email = process.env.HANDLER_EMAIL || process.env.GMAIL_USER;
const password = process.env.HANDLER_PASSWORD, duress = process.env.HANDLER_DURESS;
if (!email || !password || !duress) { console.error('Set HANDLER_EMAIL, HANDLER_PASSWORD and HANDLER_DURESS in .env first.'); process.exit(1); }
console.log('Making RSA, ElGamal and ECC keys. This can take half a minute...');
const id = await seedHandler({ email, password, duress });
if (process.argv.includes('--demo')) { await seedDemo(id, email); console.log(`Operatives: raven, kestrel, orchid, basalt, juniper (password ${DEMO_PASSWORD}, duress ${DEMO_DURESS})`); }
console.log('Handler account: alias "control", password from HANDLER_PASSWORD in .env');
await mongoose.disconnect();
