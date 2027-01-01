# Architecture

## Overview

```mermaid
flowchart TB
  subgraph Browser
    V["client/src/views"] --> A["lib/api.js"]
  end
  A -->|"HTTP, /api"| R["server/src/routes"]
  subgraph Server
    R --> G["session.js, rbac.js"]
    G --> S["services/*"]
    S --> K["kmm.js (keys)"]
    S --> L["audit.js (ledger, alerts)"]
    S --> D["vault.js (HMAC)"]
    K --> D
    L --> D
    S --> E["mailer.js"]
  end
  D --> M[("MongoDB")]
  E --> Mail["Gmail"]
  C["shared/crypto"] -.-> V
  C -.-> S
  C -.-> K
  C -.-> D
```

| Part | Job |
|---|---|
| `client/src/views` | One file for each page |
| `client/src/lib` | Globe, maps, sound, effects, keycard, requests |
| `server/src/routes/index.js` | Every address and its permission |
| `server/src/services` | The logic of each feature |
| `server/src/kmm.js` | Makes, stores, rotates and destroys keys |
| `server/src/vault.js` | Every row goes through it. It writes and checks the HMAC |
| `server/src/audit.js` | Black box ledger and alerts |
| `shared/crypto` | Algorithms used by both sides |

Every four seconds the server burns expired dispatches, checks dead-man timers, and closes old directives, picture drops and flights.

## Cryptography

| File | Content |
|---|---|
| `rsa.js` | RSA-2048, Miller-Rabin primes, OAEP padding. For profiles, key shares and the keycard |
| `elgamal.js` | ElGamal with the 2048-bit safe prime of RFC 3526, group 14. For everything else that is secret |
| `ecc.js` | ECDSA on secp256k1. Shows which agent wrote something |
| `sha256.js`, `hmac.js` | Hash and message authentication code |
| `password.js` | PBKDF2 construction with HMAC-SHA256, 12,000 rounds, 128-bit salt |
| `shamir.js` | Secret sharing in a field of size 2^521 - 1 |
| `covertext.js` | Ciphertext as harmless sentences |
| `pixels.js` | Hidden pictures and the scanner |
| `cryptanalysis.js` | The nine attacks of the Analysis lab |

Randomness comes from the operating system.

## Keys

```mermaid
stateDiagram-v2
  [*] --> active: registration
  active --> retired: rotation, private key destroyed
  active --> suspended: handler suspends the account
  suspended --> active: handler restores it
  active --> revoked: account burned
  suspended --> revoked: account burned
```

- Each account has three key pairs: RSA, ElGamal and ECC.
- Private keys are stored only in wrapped form. The ElGamal master key for this comes from `MASTER_SECRET` in `.env` and is never in the database.
- An unwrapped key stays in the memory of the server for one minute at most.
- Rotation encrypts every record of the account again. If a record was tampered with, the old key is kept so that the record can be recovered.
- Burning an account destroys its private keys, so its data can never be read again.

## Signing in

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  B->>S: alias and password
  S->>S: check the real and the duress hash, always both
  S-->>B: challenge, masked email
  alt email code
    S-->>B: 6 digits by email
    B->>S: code
  else keycard
    S-->>B: random number, encrypted with RSA
    B->>S: decrypted number
  end
  S-->>B: signed session cookie
```

A duress sign-in follows the same steps, so nothing looks different. Its session can reach only the decoy page.

**Sessions** have a token signed with HMAC and tied to the IP address and the browser. They last 15 minutes, are renewed while in use, and end after about 8 hours. They are rows in the database, so they can be cancelled at once. A stolen token that is used on another device cancels the session.

Requests that change something need a special header, which another website cannot add. This stops forged requests (CSRF).

## Data

| Collection | Content | Protection |
|---|---|---|
| `User` | Account, profile, password hashes | RSA. Alias and email can be searched only by a keyed HMAC |
| `KeyPair` | Public keys and wrapped private keys | ElGamal master key |
| `Dispatch`, `Attachment` | Messages and photos | ElGamal, ECDSA |
| `Contingency` | Dead-man timer, letters, PIN hashes | ElGamal |
| `Protocol` | Directives and key shares | ElGamal, Shamir, RSA |
| `Mission`, `Assignment` | Missions and progress | ElGamal |
| `Drop`, `DropFilm` | Picture drops | ElGamal, ECDSA |
| `Ticket` | Flights | ElGamal, ECDSA |
| `Ledger`, `Alert` | Security events | ElGamal. The ledger is also a hash chain |
| `Session`, `Challenge` | Sessions and sign-in codes | Codes are stored only as HMAC |

Every row in every collection also has a `mac` field. It covers the collection name and the id, so a valid row cannot be copied over another one.

## Roles

| Permission | Operative | Handler |
|---|:---:|:---:|
| Dispatches, dossier, keys, missions, transport, picture drops, directives | ✓ | ✓ |
| Approve, suspend and burn accounts | | ✓ |
| Global threat level, key rotation for everyone | | ✓ |
| Integrity audit, alerts, ledger, heartbeats | | ✓ |
| Plan missions, tamper lab | | ✓ |

The role is covered by the HMAC of the row. Changing it directly in MongoDB locks the account.

## Design decisions

- **No symmetric cipher.** Private keys are normally locked with AES. Here a passphrase is stretched into an ElGamal private key, and the data is encrypted for the matching public key.
- **HMAC and signatures have different jobs.** An HMAC shows that the server wrote a row. A signature shows which agent wrote the content.
- **Nodemailer uses TLS** to talk to Gmail. This protects the delivery of the email, not the data in the database.
- **Tampered rows are never saved again** with a fresh valid tag, because that would hide the attack.

The limits of the system are listed in the [README](../README.md#known-limits).

## Tests

`npm test` runs 42 tests for the algorithms, the hidden pictures and the whole server over HTTP. The database and the mail service are replaced by small stand-ins in `showcase/shims`, so MongoDB is not needed.
