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

It was built by **Group 5** for a university course in cryptography and cryptanalysis. RSA, ElGamal, elliptic curves, SHA-256, HMAC and Shamir secret sharing are all implemented in [`shared/crypto`](shared/crypto), without a cryptography library and without any symmetric cipher.

> [!WARNING]
> This is a course project for learning. Do not use it to protect real secrets. See [Known limits](#known-limits).

## Features

Every page is explained, with a picture, in **[docs/FEATURES.md](docs/FEATURES.md)**.

| | |
|---|---|
| ![Situation page with a live globe](docs/screenshots/situation.jpg) | ![An opened dispatch on paper with a photo](docs/screenshots/dispatches.jpg) |
| **Situation.** A live globe shows stations and signal routes. Click a city to open its map. | **Dispatches.** Encrypted and signed messages with photos, replies and read receipts. |
| ![A dispatch burning away](docs/screenshots/burning.jpg) | ![Ciphertext written as harmless sentences](docs/screenshots/cover-text.jpg) |
| **Burn after reading.** The ciphertext is erased. Only a signed receipt remains. | **Cover text.** Ciphertext becomes harmless sentences, and can be turned back. |
| ![Boring freight company page](docs/screenshots/decoy-desk.jpg) | ![Dead-man switch with a countdown](docs/screenshots/dead-man-switch.jpg) |
| **Duress password.** A second password opens a boring fake company site and quietly warns the handler. | **Dead-man switch.** If an agent stops checking in, sealed letters go to the chosen people. |
| ![Directive console with three key locks](docs/screenshots/directive-urgent.jpg) | ![A picture that carries a hidden message](docs/screenshots/image-developed.jpg) |
| **Split-key directives.** An order opens only when enough holders turn their keys (Shamir). | **Image drop.** Hide an encrypted message in a picture and leave it for an agent. |
| ![A broken safe after an attack](docs/screenshots/analysis-broken.jpg) | ![The same attack fails against ShadowNet](docs/screenshots/analysis-held.jpg) |
| **Analysis lab.** Nine real attacks break badly made keys. | **The same attacks on ShadowNet.** See what good key sizes and padding change. |
| ![Plane flying over the globe](docs/screenshots/flight.jpg) | ![Mission briefing with a tape recorder](docs/screenshots/mission-briefing.jpg) |
| **Transport.** Order a signed ticket under a cover name and fly to one of 59 cities. | **Missions.** The server tells the briefing only after the agent has landed in the city. |
| ![Tamper lab showing one flipped bit](docs/screenshots/tamper-lab.jpg) | ![Integrity audit that found one changed record](docs/screenshots/integrity-audit.jpg) |
| **Tamper lab.** Attack the database directly and watch the record lock itself. | **Integrity audit.** One click checks the HMAC of every row and the whole audit ledger. |

Also included: two-step sign-in by email code or RSA keycard, masked voice messages, Google satellite map and Street View, key rotation, a hash-chained audit ledger, threat levels, a panic wipe, and a live inspector that shows the real numbers behind each step.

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
- Dates, status and role can be read in the database. The HMAC only protects them from changes.
- A row HMAC cannot notice a deleted row, or an old valid copy that was put back. The ledger covers this for security events only.
- BigInt arithmetic in JavaScript does not run in constant time.
- The crypto inspector shows private values on purpose. Set `LAB_MODE=false` to turn it off.
- City maps are simplified drawings. Only the God's eye page uses real maps.
