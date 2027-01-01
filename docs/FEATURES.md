# Features

The pictures were taken from the running application with its sample data. They use the built-in showcase mode, which runs the real server code with a database in memory. Lettering can look slightly different on your computer.

**Contents:** [Signing in](#signing-in) · [Situation](#situation) · [Dispatches](#dispatches) · [Voice messages](#voice-messages) · [Missions](#missions) · [Transport](#transport) · [Image drop](#image-drop) · [Directives](#directives) · [Dead-man switch](#dead-man-switch) · [Dossier and keys](#dossier-and-keys) · [Analysis lab](#analysis-lab) · [God's eye](#gods-eye) · [Crypto inspector](#crypto-inspector) · [Handler pages](#handler-pages) · [Field guide](#field-guide)

## Signing in

### Home page

![Home page](screenshots/home.jpg)

The public page does not explain what the system does. The yellow strip shows random ciphertext written as harmless sentences.

### Request access

![Registration form](screenshots/register.jpg)

A new agent chooses an alias, a codename and **two different passwords**: the real one and the duress one. The account stays locked until a handler approves it. An RSA keycard can be made for the device.

### Password

![Sign-in page](screenshots/sign-in.jpg)

Five wrong passwords lock the account for five minutes. An unknown alias gets the same answer as a wrong password.

### Second proof

| Choose a proof | Email code |
|---|---|
| ![Choice between keycard and email code](screenshots/second-factor.jpg) | ![Code entry with a safe dial](screenshots/code-dial.jpg) |

- **Keycard:** the server encrypts a random number with the keycard's public key. Only the private key on that device can answer.
- **Email code:** six digits, valid once, for five minutes. The server stores only an HMAC of the code. It can be dialled or typed.

After a successful sign-in, the vault opens:

![Vault door](screenshots/vault-door.jpg)

### Forgot password

![Password reset page](screenshots/forgot-password.jpg)

A code is sent to the email of the account. The page never says whether an account exists. After a reset, all sessions end and the handler gets an alert.

### Duress password

![Decoy freight company page](screenshots/decoy-desk.jpg)

If someone forces an agent to sign in, the agent types the **duress password**. The visitor sees a dull freight company. At the same moment all real sessions are cancelled and the handler gets a critical alert.

## Situation

![Situation page](screenshots/situation.jpg)

The first page after signing in. The globe turns, zooms and shows stations and signal routes. The page also shows the current mission, the check-in timer and the latest dispatches.

The **light in the top bar** is the agent's own threat level: green, amber or crimson. At crimson, only essential dispatches stay visible. **Panic wipe** cancels every session on every device.

| Crimson | Hidden dispatches |
|---|---|
| ![Situation page at crimson](screenshots/threat-crimson.jpg) | ![Dispatches at crimson](screenshots/threat-crimson-dispatches.jpg) |

| Panic wipe | Afterwards |
|---|---|
| ![Panic wipe](screenshots/panic-wipe.jpg) | ![Sign-in page after a panic wipe](screenshots/panic-wipe-done.jpg) |

![City map of Istanbul](screenshots/city-map.jpg)

A click on a city opens its map with the missions there. The streets are drawn by the application. They are not real.

## Dispatches

![Dispatch with a photo](screenshots/dispatches.jpg)

Encrypted messages with photos, mission links, replies and read receipts. Each one is encrypted with ElGamal and signed with ECDSA.

![Form for a new dispatch](screenshots/write-dispatch.jpg)

The author chooses who can read it, its priority, a read limit and a timer.

![Conversation under a dispatch](screenshots/conversation.jpg)

Replies stay under the dispatch. The author sees who opened it and when.

### Burn after reading

![Burning dispatch](screenshots/burning.jpg)

When the last read is used or the timer ends, the server erases the ciphertext, the signature and the photo. A signed receipt with the hash of the destroyed ciphertext stays as proof.

![Burn receipt](screenshots/burn-receipt.jpg)

### Cover text

![Cover text](screenshots/cover-text.jpg)

Every 4 bits of ciphertext choose one of 16 words. The result reads like a travel plan, a restaurant review or a cargo list. The page decodes it again and compares it with the original. The **Raw ciphertext** tab can also read the numbers aloud like a numbers station.

![Raw ciphertext and numbers station](screenshots/raw-ciphertext.jpg)

### Flash priority

![Flash alarm](screenshots/flash-priority.jpg)

A Flash dispatch takes over the screen of everyone who receives it.

## Voice messages

| Listen | Record |
|---|---|
| ![Voice player](screenshots/voice-player.jpg) | ![Voice studio with six masks](screenshots/voice-studio.jpg) |

The sender writes a text and chooses one of six masks. The listener's own computer speaks it with a false voice. No sound is recorded or sent, only the encrypted text and the settings of the mask. With a limit, the player cracks after the last play.

![Cracking voice player](screenshots/voice-crack.jpg)

## Missions

![Mission offers](screenshots/missions.jpg)

1. Choose one of the offers.
2. Fly to the city. The server does not send the briefing before the agent has landed there.
3. Hear the briefing and remember the secret phrase.
4. Do the steps on the city map.
5. Send the report, which is encrypted and signed.

| Briefing | Field work |
|---|---|
| ![Briefing](screenshots/mission-briefing.jpg) | ![Steps on the city map](screenshots/mission-field-work.jpg) |

| A safe that opens with RSA | Result |
|---|---|
| ![RSA safe](screenshots/mission-rsa-safe.jpg) | ![Mission complete](screenshots/mission-complete.jpg) |

Each mistake costs 25 points. The ranks are Recruit, Operative, Specialist, Shadow and Legend.

![Planning a mission on the city map](screenshots/mission-planning.jpg)

Handlers can also plan missions: click the map, write the briefing and choose a leader.

## Transport

| Departure board | Passport |
|---|---|
| ![Departure board](screenshots/departure-board.jpg) | ![Passport with stamps](screenshots/passport.jpg) |

| Choose class, seat and name | Boarding pass |
|---|---|
| ![Transport page with seat map](screenshots/transport.jpg) | ![Boarding pass](screenshots/boarding-pass.jpg) |

Tickets go to any of 59 cities, in economy, business, a private jet or the cargo hold. A ticket is encrypted with ElGamal and signed with ECDSA, and the gate checks the signature.

| Flight | Landing |
|---|---|
| ![Flight](screenshots/flight.jpg) | ![Passport stamp in Tokyo](screenshots/landed.jpg) |

After the landing, the agent's station changes, and the passport gets a stamp.

## Image drop

![Image drop page](screenshots/image-drop.jpg)

Hide a message, a small photo or a marked map in a picture. Everything is encrypted and hidden in the browser, so the server never sees the message or the passphrase.

| Changed pixels | Secret brought out |
|---|---|
| ![Changed pixels](screenshots/image-hidden-pixels.jpg) | ![Developed picture](screenshots/image-developed.jpg) |

- The passphrase makes the ElGamal key **and** chooses which colour values carry the bits. No value moves by more than 1 out of 255.
- A second passphrase can open a harmless message for a captor. A picture with one message and a picture with two look the same.
- The finished picture can be left at a place in a city for one agent.

| Hide a marked map | Harmless message for a captor |
|---|---|
| ![Hiding a marked map](screenshots/image-hide-map.jpg) | ![Harmless message](screenshots/image-harmless-message.jpg) |

![Enemy scanner](screenshots/enemy-scanner.jpg)

The **enemy scanner** searches a picture for traces. Here it finds a message that was hidden with a simple tool. The same message hidden by ShadowNet can be scanned for comparison.

![Scanner finds nothing in the ShadowNet picture](screenshots/enemy-scanner-clean.jpg)

This scanner finds nothing in the ShadowNet picture. Stronger tests exist, so messages should stay short.

## Directives

| Urgent | Standard |
|---|---|
| ![Urgent directive](screenshots/directive-urgent.jpg) | ![Standard directive](screenshots/directive-standard.jpg) |

Serious orders need agreement. The order is encrypted with a new key. That key is split with Shamir secret sharing, and each holder gets one share.

- **Standard:** enough holders must turn their keys before the deadline.
- **Urgent:** the first key starts a countdown of 30, 60 or 180 seconds. If the others are too slow, every key springs back.

Handlers seal orders. Operatives can ask other agents to decide something with them.

| Countdown | Opened |
|---|---|
| ![Keys turned during a countdown](screenshots/directive-countdown.jpg) | ![Opened directive](screenshots/directive-opened.jpg) |

| The order and the curve | Ask for a decision |
|---|---|
| ![Declassified order with the Shamir curve](screenshots/directive-order.jpg) | ![Form to ask for a decision](screenshots/directive-form.jpg) |

## Dead-man switch

![Dead-man switch](screenshots/dead-man-switch.jpg)

The agent checks in by holding the fingerprint. If no check-in comes before the timer and a grace period end, the sealed letters are encrypted again for the people who should read them. Timers run from 1 minute to 72 hours, and reminders are sent by email.

With a **duress PIN**, the check-in looks normal but warns the handler and locks the letters.

| Sealed letters | PIN |
|---|---|
| ![Letters](screenshots/dead-man-letters.jpg) | ![PIN keypad](screenshots/dead-man-pin.jpg) |

| Warning on every page | Time ran out |
|---|---|
| ![Warning strip](screenshots/dead-man-warning.jpg) | ![You went dark](screenshots/dead-man-dark.jpg) |

| The handler receives the letter | The duress PIN in the alerts |
|---|---|
| ![Released letter](screenshots/dead-man-released.jpg) | ![Duress alert](screenshots/duress-alert.jpg) |

## Dossier and keys

![Dossier page](screenshots/dossier.jpg)

The agent's profile. Each field is its own RSA ciphertext. Both passwords can be changed here.

![Keys page](screenshots/keys.jpg)

Every agent has an RSA, an ElGamal and an ECC key pair. **Rotate all keys** makes new ones, encrypts all records again and destroys the old private keys. A copy of the private keys can be taken, locked with a passphrase.

![New keys after a rotation](screenshots/key-rotation.jpg)

## Analysis lab

Nine rival radio stations each made one real mistake with their cryptography.

| 1. Track the signal | 2. Read the evidence |
|---|---|
| ![Radio dial](screenshots/analysis-track.jpg) | ![Evidence](screenshots/analysis-evidence.jpg) |

| 3. Attack the station | 4. Attack ShadowNet in the same way |
|---|---|
| ![Attack succeeded](screenshots/analysis-broken.jpg) | ![Attack failed](screenshots/analysis-held.jpg) |

| Attack | The mistake |
|---|---|
| Fermat's factorization | The two primes are neighbours |
| Wiener's attack | The private key is short |
| Pollard's rho | The RSA number has only 57 bits |
| Baby steps, giant steps | The prime has only about 39 bits |
| Repeated nonce | The same random number was used for two messages |
| Guessing without padding | RSA without random padding |
| Håstad's broadcast attack | One unpadded message to three people with e = 3 |
| Password guessing | One round of hashing and no salt |
| Timing attack | Secrets compared with a normal `===` |

**Bigger keys** measures how fast the work grows, and **Break it yourself** is a puzzle against the clock.

![Graph of the time needed for bigger keys](screenshots/analysis-bigger-keys.jpg)

![RSA puzzle](screenshots/analysis-puzzle.jpg)

## God's eye

![God's eye](screenshots/gods-eye.png)

A satellite map with Street View. With a Google Maps key, a click on a street puts the agent there. Without a key, a simpler version opens. Only the chosen place is sent to Google. [How to set it up](SETUP.md#google-maps-optional)

## Crypto inspector

![Crypto inspector](screenshots/crypto-inspector.jpg)

A drawer on every page shows the real numbers of the last requests: ElGamal values, signatures, salts and HMAC tags. It exists for teaching and is off when `LAB_MODE=false`.

## Handler pages

Only a handler sees these two pages. The server checks the permission again on every request.

### Command console

| Requests | Accounts |
|---|---|
| ![Access request](screenshots/console-requests.jpg) | ![Accounts](screenshots/console-accounts.jpg) |
| Approve or decline new agents. | Suspend, restore or burn an account. Burning destroys its private keys. |
| ![Alerts](screenshots/console-alerts.jpg) | ![Integrity audit](screenshots/integrity-audit.jpg) |
| Duress, tampering and access alerts. | Checks the HMAC of every row and every link of the ledger. |
| ![Posture and keys](screenshots/console-posture-and-keys.jpg) | ![Heartbeats](screenshots/heartbeats.jpg) |
| Global threat level, and new keys for everyone. | The check-in timers of all agents. |

![Black box ledger](screenshots/black-box-ledger.jpg)

The **black box** stores security events. Each entry contains the hash of the entry before it, so a changed or removed entry breaks the chain.

### Tamper lab

![Tamper lab](screenshots/tamper-lab.jpg)

Play an attacker who can write to MongoDB. Flip one bit, swap two records or change a role, and the HMAC no longer matches. The record locks itself and the handler gets an alert.

![Session hijack simulator](screenshots/session-hijack.jpg)

The session hijack simulator edits, steals and replays a real session token against the same check that guards every request.

## Field guide

![Field guide](screenshots/field-guide.jpg)

An overview of everything the system can do, for signed-in agents only.
