// All settings come from the .env file. Secrets are never written in the code.
const env = (k, d) => (typeof process !== 'undefined' && process.env?.[k]) || d;

export const config = {
  port: +env('PORT', 5000),
  mongo: env('MONGO_URI', 'mongodb://127.0.0.1:27017/shadownet'),
  masterSecret: env('MASTER_SECRET', ''),
  masterSalt: env('MASTER_SALT', ''),
  gmailUser: env('GMAIL_USER', ''),
  gmailPass: env('GMAIL_APP_PASSWORD', '').replace(/\s/g, ''),
  lab: env('LAB_MODE', 'true') === 'true', // turns the Inspector and tamper lab on
  loginLimit: +env('LOGIN_LIMIT', 40), // sign-in requests per minute for one address
  mapsKey: env('GOOGLE_MAPS_KEY', '').trim(), // EXTRA 23: Google Maps, may stay empty
  otpMs: 5 * 60e3,
  sessionMs: 15 * 60e3,
  sessionMaxMs: 8 * 3600e3,
};
if (config.masterSecret.length < 32 || config.masterSalt.length < 32) throw new Error('MASTER_SECRET / MASTER_SALT missing. Run "npm run setup" first.');
