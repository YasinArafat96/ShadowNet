/* ╔══════════════════════════════════════════════════════════════════════════╗
   ║  REQUIREMENT 4  ·  SENDING THE ONE-TIME CODE BY EMAIL                    ║
   ║  Sends from GMAIL_USER with a Gmail "App Password" (see README).         ║
   ║  Nodemailer only delivers the message. It does no encryption for us.     ║
   ╚══════════════════════════════════════════════════════════════════════════╝ */
import nodemailer from 'nodemailer';
import { config } from './config.js';

const live = !!(config.gmailUser && config.gmailPass);
const transport = live ? nodemailer.createTransport({ service: 'gmail', auth: { user: config.gmailUser, pass: config.gmailPass } }) : null;

// FEATURE 6: reminder that a dead-man timer is running out. It says nothing secret.
export async function sendReminder(to, due, last) {
  const time = new Date(due).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), subject = last ? `Last reminder: check in before ${time}` : `Reminder: check in before ${time}`;
  if (!live) return console.log(`[email not set up] To ${to}: ${subject}`);
  await transport.sendMail({ from: `"ShadowNet" <${config.gmailUser}>`, to, subject, text: `${last ? 'Very little time is left.' : 'Your timer is running out.'} Open ShadowNet and check in before ${time}.` });
}

// Short news without secrets: a new request for the handler, or an approval.
export async function sendNotice(to, subject, text) {
  if (!live) return console.log(`[email not set up] To ${to}: ${subject}`);
  await transport.sendMail({ from: `"ShadowNet" <${config.gmailUser}>`, to, subject, text });
}

export async function sendOtp(to, code, use = 'access') {
  if (!live) {
    console.log(`\n┌────────────────────────────────────────────┐\n│  EMAIL IS NOT SET UP. Code for ${to}\n│  >>>  ${code}  <<<\n└────────────────────────────────────────────┘\n`);
    return { delivered: 'console' };
  }
  try {
    await transport.sendMail({
      from: `"ShadowNet" <${config.gmailUser}>`, to, subject: `${code} is your ShadowNet ${use} code`,
      text: `Your ShadowNet ${use} code is ${code}. It works once and expires in 5 minutes. ${use === 'access' ? 'If you did not try to sign in, change your password.' : 'If you did not ask for it, ignore this email. Never give the code to anyone.'}`,
      html: `<div style="background:#0a2226;padding:40px 16px;font-family:Arial,sans-serif"><div style="max-width:440px;margin:auto;background:#e3d3a8;color:#20180c;padding:32px"><p style="margin:0 0 20px;font:700 22px Arial">ShadowNet</p><p style="margin:0 0 8px">Your ${use} code</p><p style="margin:0 0 20px;font:700 40px 'Courier New',monospace;letter-spacing:8px">${code}</p><p style="margin:0;font-size:14px;line-height:1.5">It works once and expires in 5 minutes. ${use === 'access' ? 'If you did not try to sign in, change your password.' : 'If you did not ask for it, ignore this email. Never give the code to anyone.'}</p></div></div>`,
    });
    return { delivered: 'email' };
  } catch (e) {
    console.error('Gmail refused the message:', e.message);
    throw Object.assign(new Error('The code could not be emailed. Check GMAIL_USER and GMAIL_APP_PASSWORD on the server.'), { status: 502 });
  }
}
