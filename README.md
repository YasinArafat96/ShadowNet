<div align="center">

# ShadowNet

**A spy-themed, encrypted intelligence network. Every cryptographic algorithm in it is written from scratch.**

![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?logo=express&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js_22-5FA04E?logo=nodedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_6-646CFF?logo=vite&logoColor=white)

![ShadowNet home page with a dotted globe](docs/screenshots/home.jpg)

[Features](#features) · [Run it](#run-it-on-your-computer) · [How it works](#how-the-security-works) · [Documentation](#documentation) · [Limits](#known-limits)

</div>

## About

ShadowNet is a web application where field agents send secret messages, travel between cities, carry out missions and protect their keys, while a handler watches over the network.

It was built by **Md. Yasin Arafat, Rafi Ali, Nusrat Zahin Chowdhury** for a university course in cryptography and cryptanalysis. RSA, ElGamal, elliptic curves, SHA-256, HMAC and Shamir secret sharing are all implemented in [`shared/crypto`](shared/crypto), without a cryptography library and without any symmetric cipher.

> [!WARNING]
> This is a course project for learning. Do not use it to protect real secrets. See [Known limits](#known-limits).

## Features

Longer explanations are in **[docs/FEATURES.md](docs/FEATURES.md)**.

**Jump to:** [Signing in](#signing-in) · [The network](#the-network) · [Messages](#messages) · [Hidden pictures](#hidden-pictures) · [Missions and travel](#missions-and-travel) · [Orders and safety](#orders-and-safety) · [Analysis lab](#analysis-lab) · [For the handler](#for-the-handler)

### Signing in

| | |
|---|---|
| ![Two-step sign-in](docs/screenshots/code-dial.jpg) | ![RSA keycard](docs/screenshots/second-factor.jpg) |
| **Two-step sign-in.** After the password, a six-digit code comes by email. Dial it or type it. | **RSA keycard.** Or prove who you are with a private key stored on your own device. |
| ![Request access](docs/screenshots/register.jpg) | ![Forgot password](docs/screenshots/forgot-password.jpg) |
| **Request access.** New agents choose two passwords and wait for a handler to approve them. | **Forgot password.** Reset it with an email code. The page never says if an account exists. |
| ![Duress password](docs/screenshots/decoy-desk.jpg) | ![Panic wipe](docs/screenshots/panic-wipe.jpg) |
| **Duress password.** The second password opens a boring fake company site and warns the handler quietly. | **Panic wipe.** One click cancels every session on every device. |

### The network

| | |
|---|---|
| ![Live globe](docs/screenshots/situation.jpg) | ![City missions](docs/screenshots/city-map.jpg) |
| **Live globe.** Stations and signal routes. Click a city to open its map. | **City missions.** Every city has a map with its missions. Briefings are only for the leader and handlers. |
| ![Threat levels](docs/screenshots/threat-crimson.jpg) | ![Crimson mode](docs/screenshots/threat-crimson-dispatches.jpg) |
| **Threat levels.** Green, amber and crimson change the light of the whole system. | **Crimson mode.** Only essential dispatches stay visible, and the handler is warned. |
| ![Encrypted dossier](docs/screenshots/dossier.jpg) | ![God’s eye](docs/screenshots/gods-eye.png) |
| **Encrypted dossier.** Each field of the profile is its own RSA ciphertext. | **God’s eye.** A real Google satellite map with Street View. Jump to any place in the world. |

### Messages

| | |
|---|---|
| ![Dispatches](docs/screenshots/dispatches.jpg) | ![Conversations](docs/screenshots/conversation.jpg) |
| **Dispatches.** Encrypted and signed messages, with encrypted photos. | **Conversations.** Replies and read receipts. Each reply can burn alone. |
| ![Burn after reading](docs/screenshots/burning.jpg) | ![Burn receipt](docs/screenshots/burn-receipt.jpg) |
| **Burn after reading.** A read limit or a timer destroys the message. | **Burn receipt.** A signed receipt proves what was destroyed, without showing it. |
| ![Cover text](docs/screenshots/cover-text.jpg) | ![Numbers station](docs/screenshots/raw-ciphertext.jpg) |
| **Cover text.** Ciphertext becomes harmless sentences, and can be turned back. | **Numbers station.** The raw ciphertext can be read aloud like an old spy radio. |
| ![Flash priority](docs/screenshots/flash-priority.jpg) | ![Crypto inspector](docs/screenshots/crypto-inspector.jpg) |
| **Flash priority.** An emergency message takes over the screen. | **Crypto inspector.** Shows the real numbers behind every step, live. |
| ![Masked voice messages](docs/screenshots/voice-player.jpg) | ![Cracking player](docs/screenshots/voice-crack.jpg) |
| **Masked voice messages.** You write it. The listener hears a stranger. | **Cracking player.** After the last play, the player breaks and the message is gone. |

### Hidden pictures

| | |
|---|---|
| ![Image drop](docs/screenshots/image-drop.jpg) | ![The real message](docs/screenshots/image-developed.jpg) |
| **Image drop.** Hide an encrypted message, photo or map in a picture and leave it in a city. | **The real message.** The right passphrase brings the secret out. |
| ![The harmless message](docs/screenshots/image-harmless-message.jpg) | ![Enemy scanner](docs/screenshots/enemy-scanner.jpg) |
| **The harmless message.** A second passphrase opens something innocent, for a captor. | **Enemy scanner.** Play the enemy and search a picture for traces. |

### Missions and travel

| | |
|---|---|
| ![Mission offers](docs/screenshots/missions.jpg) | ![Briefing](docs/screenshots/mission-briefing.jpg) |
| **Mission offers.** Choose an offer, earn points and rise from Recruit to Legend. | **Briefing.** Told only after the agent has landed in the city. |
| ![Field work](docs/screenshots/mission-field-work.jpg) | ![RSA safe](docs/screenshots/mission-rsa-safe.jpg) |
| **Field work.** Meet the contact, say the phrase and reach the target on the map. | **RSA safe.** Open a safe by decrypting its code with real RSA. |
| ![Transport](docs/screenshots/transport.jpg) | ![Signed ticket](docs/screenshots/boarding-pass.jpg) |
| **Transport.** Choose one of 59 cities, a class, a seat and a cover name. | **Signed ticket.** Encrypted with ElGamal, signed with ECDSA and checked at the gate. |
| ![Flight](docs/screenshots/flight.jpg) | ![Passport](docs/screenshots/passport.jpg) |
| **Flight.** The plane follows the shortest way over the globe. | **Passport.** One stamp for every landing. |

### Orders and safety

| | |
|---|---|
| ![Split-key directives](docs/screenshots/directive-countdown.jpg) | ![Opened order](docs/screenshots/directive-opened.jpg) |
| **Split-key directives.** An order opens only when enough holders turn their keys (Shamir). | **Opened order.** The key is rebuilt, and the holders sign that they have read it. |
| ![Ask for a decision](docs/screenshots/directive-form.jpg) | ![Dead-man switch](docs/screenshots/dead-man-switch.jpg) |
| **Ask for a decision.** Agents can ask others to decide something with them. | **Dead-man switch.** Hold the fingerprint to check in before the timer ends. |
| ![Duress PIN](docs/screenshots/dead-man-pin.jpg) | ![Going dark](docs/screenshots/dead-man-dark.jpg) |
| **Duress PIN.** The second PIN looks normal, but warns the handler and locks the letters. | **Going dark.** No check-in? The sealed letters go to the chosen people. |
| ![Key management](docs/screenshots/keys.jpg) | ![Key rotation](docs/screenshots/key-rotation.jpg) |
| **Key management.** Every agent has RSA, ElGamal and ECC keys with fingerprints. | **Key rotation.** New keys, all records encrypted again, old private keys destroyed. |

### Analysis lab

| | |
|---|---|
| ![Track a signal](docs/screenshots/analysis-track.jpg) | ![Read the evidence](docs/screenshots/analysis-evidence.jpg) |
| **Track a signal.** Nine rival stations each made one real mistake. | **Read the evidence.** Find the mistake and choose the attack that fits. |
| ![Break it](docs/screenshots/analysis-broken.jpg) | ![Attack ShadowNet](docs/screenshots/analysis-held.jpg) |
| **Break it.** Fermat, Wiener, Pollard, Håstad and five more attacks. | **Attack ShadowNet.** Run the same attack against the keys of this project. |
| ![Bigger keys](docs/screenshots/analysis-bigger-keys.jpg) | ![Break it yourself](docs/screenshots/analysis-puzzle.jpg) |
| **Bigger keys.** Measure how fast the work grows with the key size. | **Break it yourself.** Factor a small RSA number by hand, against the clock. |

### For the handler

| | |
|---|---|
| ![Access requests](docs/screenshots/console-requests.jpg) | ![Accounts](docs/screenshots/console-accounts.jpg) |
| **Access requests.** Approve or decline new agents. | **Accounts.** Suspend, restore or burn an account. |
| ![Alerts](docs/screenshots/duress-alert.jpg) | ![Integrity audit](docs/screenshots/integrity-audit.jpg) |
| **Alerts.** Duress, missed check-ins and tampering. | **Integrity audit.** Checks the HMAC of every row in the database. |
| ![Heartbeat wall](docs/screenshots/heartbeats.jpg) | ![Black box ledger](docs/screenshots/black-box-ledger.jpg) |
| **Heartbeat wall.** The check-in timers of all agents. | **Black box ledger.** Security events in a hash chain. |
| ![Posture and keys](docs/screenshots/console-posture-and-keys.jpg) | ![Plan missions](docs/screenshots/mission-planning.jpg) |
| **Posture and keys.** Set the threat level, or give everyone new keys. | **Plan missions.** Click the city map and choose a leader. |
| ![Tamper lab](docs/screenshots/tamper-lab.jpg) | ![Session hijack simulator](docs/screenshots/session-hijack.jpg) |
| **Tamper lab.** Change one bit in the database and watch the record lock itself. | **Session hijack simulator.** Try to steal and replay a real session token. |

## Run it on your computer

**You need:** [Node.js 22](https://nodejs.org) and [MongoDB Community Server](https://www.mongodb.com/try/download/community), running as a service.

```bash
git clone https://github.com/YasinArafat96/shadownet.git
cd shadownet
npm install
npm run setup       # creates .env and shows the handler password. Write it down.
```

Open `.env` and put your own Gmail address after `GMAIL_USER=` and `HANDLER_EMAIL=`. Then:

```bash
npm run seed:demo   # fills the database with a sample network
npm run doctor      # checks Node, MongoDB and Gmail
npm run dev         # opens http://127.0.0.1:5173
```

A Gmail app password is optional. Without it, the sign-in codes are printed in the terminal. The full guide, with Gmail, Google Maps and solutions for common problems, is in **[docs/SETUP.md](docs/SETUP.md)**.

### Demo accounts

These exist only in your own local database, after `npm run seed:demo`.

| Alias | Role | Password | Duress password |
|---|---|---|---|
| `control` | Handler | shown by `npm run setup` | shown by `npm run setup` |
| `raven`, `kestrel`, `orchid`, `basalt`, `juniper` | Field operative | `Nightfall-77` | `Daybreak-11` |
| `sparrow` | Waiting for approval | `Nightfall-77` | `Daybreak-11` |

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the server and the website for development |
| `npm run build`, then `npm start` | Builds the website and serves everything from the server |
| `npm test` | Runs the 42 automatic tests (Node 22.15 or newer, no MongoDB needed) |
| `npm run doctor` | Finds problems on your computer and says how to fix them |
| `npm run reset` | **Erases the database** and fills it with the sample network again |
| `npm run map` | Updates [REQUIREMENTS_MAP.md](REQUIREMENTS_MAP.md) |

## How the security works

| Job | How it is done |
|---|---|
| Names, emails, profiles | RSA-2048 with OAEP padding, one ciphertext for each field |
| Messages, missions, tickets, letters | ElGamal-2048, with a new random number for every block |
| Who wrote it | ECDSA signatures on curve secp256k1 |
| Passwords | 128-bit salt and 12,000 rounds of HMAC-SHA256 (PBKDF2 construction) |
| Changes in the database | HMAC-SHA256 over every row, checked on every read |
| Private keys | Wrapped with an ElGamal master key that is never stored in the database |
| Sessions | Signed token, tied to one device, 15 minutes, HttpOnly and SameSite cookie |
| Access | Two roles. Every route asks for one named permission |
| Security events | A ledger where each entry contains the hash of the one before |

```mermaid
flowchart LR
  B["React website"] -->|"/api + session cookie"| E["Express server"]
  E --> S["Session and permission checks"]
  S --> V["Services"]
  V --> K["Key management"]
  V --> H["Vault: HMAC on every row"]
  H --> M[("MongoDB, ciphertext only for secrets")]
  B -.-> C["shared/crypto"]
  K -.-> C
  H -.-> C
```

The details, with key life cycle and data model, are in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Project structure

```text
shadownet/
├── client/src/       React website: views (pages) and lib (globe, maps, sound, effects)
├── server/src/       Express server: routes, services, sessions, keys, database
├── shared/           Code used by both sides
│   └── crypto/       All cryptography, written from scratch
├── scripts/          setup, doctor and requirements map
├── showcase/         One-page demo build and the stand-ins used by the tests
├── tests/            42 automatic tests
└── docs/             Documentation and screenshots
```

## Documentation

| Document | Content |
|---|---|
| [Features](docs/FEATURES.md) | Every page, with pictures |
| [Setup](docs/SETUP.md) | Installation, Gmail, Google Maps, problems and solutions |
| [Architecture](docs/ARCHITECTURE.md) | Cryptography, keys, data model, design decisions |
| [API](docs/API.md) | Every address of the server and its permission |
| [Demo guide](docs/DEMO.md) | Short walks through the main features |
| [Requirements map](REQUIREMENTS_MAP.md) | Where each requirement is in the code |

## Known limits

- The server can decrypt data for allowed users. This is encryption at rest, not end-to-end encryption.
- Dates, status, role, who sent a message to whom, browser name and event types can be read in the database. The HMAC only protects them from changes.
- A row HMAC cannot notice a deleted row, or an old valid copy that was put back. The ledger covers this for security events only.
- BigInt arithmetic in JavaScript does not run in constant time.
- The crypto inspector shows private values on purpose. Set `LAB_MODE=false` to turn it off.
- City maps are simplified drawings. Only the God's eye page uses real maps.
- Key rotation covers user keys only. The system key (alerts, ledger, missions and directives) and the master key (locks all private keys) are not rotated yet. This is future work.
