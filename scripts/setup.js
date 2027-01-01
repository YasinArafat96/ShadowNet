// Creates the .env file with strong random secrets. It never overwrites one.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBelow, randomHex } from '../shared/crypto/index.js';
if (existsSync('.env')) { console.log('.env already exists, nothing was changed.'); process.exit(); }
const words = ['Harbour', 'Lantern', 'Compass', 'Falcon', 'Granite', 'Monsoon', 'Velvet', 'Orbit'];
const pass = () => `${words[Number(randomBelow(8n))]}-${words[Number(randomBelow(8n))]}-${1000 + Number(randomBelow(9000n))}`;
const real = pass(); let duress = pass(); while (duress === real) duress = pass();
const put = (s, k, v) => s.replace(new RegExp(`^${k}=$`, 'm'), `${k}=${v}`);
let env = readFileSync('.env.example', 'utf8');
for (const [k, v] of [['MASTER_SECRET', randomHex(48)], ['MASTER_SALT', randomHex(16)], ['HANDLER_PASSWORD', real], ['HANDLER_DURESS', duress]]) env = put(env, k, v);
writeFileSync('.env', env);
console.log(`.env was created.\n  Handler alias:    control\n  Password:         ${real}\n  Duress password:  ${duress}\nNow put your Gmail app password in .env (GMAIL_APP_PASSWORD).`);
