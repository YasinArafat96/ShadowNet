# API

All addresses start with `/api`. Answers are JSON.

- Requests other than `GET` need the header `X-ShadowNet: 1`.
- The session is an HttpOnly cookie. The time when it ends is in the header `X-Session-Expires`.
- A duress session gets `404` for everything except its decoy page, `/auth/me` and `/auth/logout`.
- With `LAB_MODE=true`, answers can contain `_trace`, which the crypto inspector shows.
- Errors look like `{ "error": "..." }`. A tampered record also has `"tamper": true` and status `409`.

The permissions are defined in [`server/src/rbac.js`](../server/src/rbac.js).

## Signing in

| Method | Address | Permission | What it does |
|---|---|---|---|
| POST | `/auth/register` | Public | Ask for an account |
| POST | `/auth/login` | Public | Check the password, start a challenge |
| POST | `/auth/2fa/begin` | Public | Send a code or a keycard challenge |
| POST | `/auth/2fa/verify` | Public | Check the second proof, open the session |
| POST | `/auth/reset/begin` | Public | Send a password reset code |
| POST | `/auth/reset/finish` | Public | Save the new password |
| POST | `/auth/logout` | Signed in | End this session |
| GET | `/auth/me` | Signed in | Who is signed in |
| GET | `/desk` | Signed in | Data of the decoy page, for duress sessions only |
| POST | `/auth/panic` | Signed in | Cancel every session of this account |

## Overview

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/ops` | `ops.view` | Overview for the Situation page |
| GET | `/contacts` | `dispatch.write` | People who can receive messages |
| GET | `/eye` | `eye.use` | Google Maps key for the browser |

## Dispatches

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/dispatches` | `dispatch.read` | List of dispatches |
| POST | `/dispatches` | `dispatch.write` | Write a dispatch, reply or voice message |
| POST | `/dispatches/:id/open` | `dispatch.read` | Open one, uses a read if it is limited |
| POST | `/dispatches/:id/thread` | `dispatch.read` | Replies and read receipts |
| POST | `/dispatches/:id/burn-mine` | `dispatch.read` | Remove it for me only |
| PUT | `/dispatches/:id` | `dispatch.write` | Edit |
| DELETE | `/dispatches/:id` | `dispatch.write` | Burn for everyone |

## Dossier and keys

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/dossier` | `dossier.own` | Own profile |
| PUT | `/dossier` | `dossier.own` | Update the profile or threat level |
| PUT | `/dossier/password` | `dossier.own` | Change the real or duress password |
| GET | `/keys` | `keys.own` | Own public keys with fingerprints |
| POST | `/keys/rotate` | `keys.own` | Make new keys, encrypt everything again |
| POST | `/keys/export` | `keys.own` | Private keys, locked with a passphrase |

## Dead-man switch

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/switch` | `switch.own` | State of the dead-man switch |
| PUT | `/switch` | `switch.own` | Save timer, letters and PINs |
| POST | `/switch/open` | `switch.own` | Read the letters with the PIN |
| POST | `/switch/checkin` | `switch.own` | Check in |
| GET | `/switch/inbox` | `switch.own` | Letters released to me |
| GET | `/switch/watch` | `switch.watch` (handler) | Timers of all agents |

## Directives

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/directives` | `protocol.hold` | Directives with a key for me |
| POST | `/directives` | `protocol.request` | Seal an order or ask for a decision |
| POST | `/directives/live` | `protocol.hold` | Who is at the console now |
| POST | `/directives/:id/refuse` | `protocol.hold` | Refuse |
| POST | `/directives/:id/confirm` | `protocol.hold` | Sign the opened order |
| POST | `/directives/:id/cancel` | `protocol.hold` | Cancel |
| POST | `/directives/:id/turn` | `protocol.hold` | Turn my key |

## Missions

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/missions/:sector` | `mission.read` | Missions in a city |
| POST | `/missions` | `mission.manage` (handler) | Plan a mission |
| POST | `/missions/:id/change` | `mission.manage` (handler) | Change a mission |
| GET | `/field` | `mission.do` | Offers, active mission and rank |
| POST | `/field` | `mission.do` | Accept a mission |
| POST | `/field/:id/brief` | `mission.do` | Hear the briefing, only in the city |
| POST | `/field/:id/step` | `mission.do` | Do the next step |
| DELETE | `/field/:id` | `mission.do` | Give the mission back |

## Picture drops

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/drops` | `drop.use` | Pictures for me and from me |
| POST | `/drops` | `drop.use` | Leave a picture |
| POST | `/drops/sign` | `drop.use` | Sign the hash of a message |
| POST | `/drops/verify` | `drop.use` | Check such a signature |
| POST | `/drops/:id/collect` | `drop.use` | Collect a picture |
| DELETE | `/drops/:id` | `drop.use` | Erase a picture |

## Transport

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/transport` | `travel` | Ticket, station and passport |
| POST | `/transport` | `travel` | Order a ticket |
| POST | `/transport/:id/board` | `travel` | Board |
| POST | `/transport/:id/arrive` | `travel` | Land, changes the station |
| DELETE | `/transport/:id` | `travel` | Cancel the ticket |

## Command console

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/console/accounts` | `account.manage` (handler) | All accounts |
| POST | `/console/accounts/:id/:action` | `account.manage` (handler) | Approve, suspend, restore or burn |
| POST | `/console/posture` | `posture.set` (handler) | Set the global threat level |
| POST | `/console/rotate` | `keys.rotateAll` (handler) | New keys for everyone |
| GET | `/console/rotate` | `keys.rotateAll` (handler) | Progress of that job |
| POST | `/console/scan` | `integrity.scan` (handler) | Full integrity audit |
| GET | `/console/alerts` | `alerts.read` (handler) | Alerts |
| POST | `/console/alerts/:id/ack` | `alerts.read` (handler) | Acknowledge an alert |
| GET | `/console/ledger` | `ledger.read` (handler) | Black box ledger |

## Tamper lab

| Method | Address | Permission | What it does |
|---|---|---|---|
| GET | `/lab/rows` | `lab.tamper` (handler) | Records that can be attacked |
| POST | `/lab/attack` | `lab.tamper` (handler) | Change a record directly |
| POST | `/lab/restore` | `lab.tamper` (handler) | Put the originals back |
| POST | `/lab/hijack` | `lab.tamper` (handler) | Session hijack simulator |
