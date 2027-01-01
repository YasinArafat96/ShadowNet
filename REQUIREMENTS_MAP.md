# Where each requirement is in the code

Made by `npm run map`. In VS Code press Ctrl+Shift+F and search for `REQUIREMENT 5`, `FEATURE 2` and so on.

## Requirements from the PDF

**REQUIREMENT 1**

- `server/src/routes/index.js:35` ---- REQUIREMENT 1 + 4: registration, login, second factor ----------------
- `server/src/services/auth.js:18` REQUIREMENT 1 · REGISTRATION MODULE
- `server/src/services/auth.js:73` REQUIREMENT 1 · LOGIN MODULE (factor 1 of 2: the password)
- `client/src/views/Login.jsx:2` REQUIREMENT 1 + 4 · LOGIN SCREEN WITH TWO-STEP AUTHENTICATION
- `client/src/views/Register.jsx:2` REQUIREMENT 1 · REGISTRATION SCREEN

**REQUIREMENT 2**

- `server/src/services/auth.js:19` REQUIREMENT 2 · ALL USER INFORMATION IS ENCRYPTED BEFORE STORAGE
- `server/src/services/auth.js:55` REQUIREMENT 2: encrypted here, BEFORE the row is saved
- `server/src/services/transport.js:4` the landing, and it is stored encrypted (REQUIREMENT 2 and 6, RSA).

**REQUIREMENT 3**

- `server/src/services/auth.js:59` REQUIREMENT 3: only salted hashes are stored
- `server/src/services/auth.js:218` REQUIREMENT 3: a new salt and a new hash
- `server/src/services/contingency.js:44` one also warns the handler quietly. REQUIREMENT 3: both are stored only
- `shared/crypto/password.js:2` REQUIREMENT 3 · PASSWORD HASHING AND SALTING · part 2 of 2
- `shared/crypto/sha256.js:2` REQUIREMENT 3 · PASSWORD HASHING · part 1 of 2

**REQUIREMENT 4**

- `server/src/mailer.js:2` REQUIREMENT 4 · SENDING THE ONE-TIME CODE BY EMAIL
- `server/src/routes/index.js:35` ---- REQUIREMENT 1 + 4: registration, login, second factor ----------------
- `server/src/services/auth.js:118` REQUIREMENT 4 · TWO-STEP AUTHENTICATION (factor 2 of 2)
- `client/src/lib/Dial.jsx:2` REQUIREMENT 4 · TWO-STEP AUTHENTICATION · the combination dial
- `client/src/lib/keycard.js:2` REQUIREMENT 4 · TWO-STEP AUTHENTICATION · browser half of option B
- `client/src/views/Login.jsx:2` REQUIREMENT 1 + 4 · LOGIN SCREEN WITH TWO-STEP AUTHENTICATION

**REQUIREMENT 5**

- `server/src/kmm.js:2` REQUIREMENT 5 · KEY MANAGEMENT MODULE (KMM)
- `server/src/routes/index.js:86` ---- REQUIREMENT 5: key management ----------------------------------------
- `server/src/services/console.js:70` REQUIREMENT 5 + FEATURE 7: mandatory global key rotation, run in the background
- `shared/crypto/elgamal.js:65` REQUIREMENT 5 + 9 · PASSPHRASE WRAPPING WITHOUT A SYMMETRIC CIPHER
- `client/src/views/Keys.jsx:2` REQUIREMENT 5 · KEY MANAGEMENT MODULE · screen

**REQUIREMENT 6**

- `server/src/routes/index.js:72` ---- REQUIREMENT 6: posts -------------------------------------------------
- `server/src/routes/index.js:81` ---- REQUIREMENT 6: profile -----------------------------------------------
- `server/src/services/dispatch.js:2` REQUIREMENT 6 · CREATE, VIEW AND EDIT POSTS ("DISPATCHES")
- `server/src/services/dispatch.js:168` REQUIREMENT 6 + 10: posts use ElGamal, profiles use RSA
- `server/src/services/dossier.js:3` REQUIREMENT 6 · VIEW AND UPDATE PROFILES (encrypted with RSA)
- `server/src/services/transport.js:70` REQUIREMENT 6: the profile is updated, encrypted again with RSA
- `client/src/views/Dispatches.jsx:2` REQUIREMENT 6 · CREATE, VIEW AND EDIT POSTS
- `client/src/views/Dossier.jsx:2` REQUIREMENT 6 · VIEW AND UPDATE PROFILE

**REQUIREMENT 7**

- `server/src/models.js:2` REQUIREMENT 7 · ALL CRITICAL DATA IS STORED ENCRYPTED
- `server/src/services/field.js:6` there"). Progress is ElGamal ciphertext (REQUIREMENT 7). The final
- `server/src/services/mission.js:3` REQUIREMENT 7 · name, city, position, briefing and dates are ElGamal
- `server/src/services/transport.js:6` encrypted with ElGamal (REQUIREMENT 7) and signed with ECDSA. The gate

**REQUIREMENT 8**

- `server/src/vault.js:2` REQUIREMENT 8 · MAC INTEGRITY VERIFICATION · part 2 of 2
- `shared/crypto/hmac.js:2` REQUIREMENT 8 · MESSAGE AUTHENTICATION CODE · part 1 of 2

**REQUIREMENT 9**

- `shared/crypto/elgamal.js:2` REQUIREMENT 9 + 10 · ASYMMETRIC ALGORITHM No. 2 · ELGAMAL-2048
- `shared/crypto/elgamal.js:65` REQUIREMENT 5 + 9 · PASSPHRASE WRAPPING WITHOUT A SYMMETRIC CIPHER
- `shared/crypto/pixels.js:4` passphrase (REQUIREMENT 9: no symmetric cipher is used).
- `shared/crypto/pixels.js:42` REQUIREMENT 9: ElGamal encryption, from scratch
- `shared/crypto/rsa.js:2` REQUIREMENT 9 + 10 · ASYMMETRIC ALGORITHM No. 1 · RSA-2048

**REQUIREMENT 10**

- `server/src/services/dispatch.js:168` REQUIREMENT 6 + 10: posts use ElGamal, profiles use RSA
- `shared/crypto/ecc.js:2` REQUIREMENT 10 · THIRD ASYMMETRIC TECHNIQUE · ELLIPTIC CURVES
- `shared/crypto/elgamal.js:2` REQUIREMENT 9 + 10 · ASYMMETRIC ALGORITHM No. 2 · ELGAMAL-2048
- `shared/crypto/rsa.js:2` REQUIREMENT 9 + 10 · ASYMMETRIC ALGORITHM No. 1 · RSA-2048

**REQUIREMENT 11**

- `server/src/rbac.js:2` REQUIREMENT 11 · ROLE-BASED ACCESS CONTROL (RBAC)
- `server/src/routes/index.js:144` ---- REQUIREMENT 11 + FEATURE 7: handlers only -----------------------------
- `server/src/services/auth.js:67` REQUIREMENT 11: a new operative stays locked out until a handler approves.
- `server/src/services/field.js:5` they are in that city (REQUIREMENT 11, "need to know, need to be
- `server/src/services/mission.js:6` REQUIREMENT 11 · handlers plan missions. An operative reads the full
- `client/src/App.jsx:32` REQUIREMENT 11 (RBAC): operatives do not even see these two pages. The server
- `client/src/views/Console.jsx:3` REQUIREMENT 11 · administrator-only actions
- `client/src/views/GodsEye.jsx:3` REQUIREMENT 11 + 12: only a signed-in agent gets this page and the key.

**REQUIREMENT 12**

- `server/src/session.js:2` REQUIREMENT 12 · SECURE SESSION MANAGEMENT
- `server/src/routes/index.js:48` ---- REQUIREMENT 12: from here on, every request needs a valid session ----
- `client/src/App.jsx:112` PANIC WIPE (REQUIREMENT 12): one click cancels every session on every device.
- `client/src/views/GodsEye.jsx:3` REQUIREMENT 11 + 12: only a signed-in agent gets this page and the key.

## Features from the project document

**FEATURE 1**

- `server/src/services/dispatch.js:51` FEATURE 1 · BURN AFTER READING AND SELF-DESTRUCT
- `server/src/services/dispatch.js:297` FEATURE 1 (continued): a reader burns only THEIR OWN copy. The server never
- `client/src/lib/ui.jsx:58` FEATURE 1: red warning lines run over the whole page first. During that time it
- `client/src/lib/ui.jsx:66` FEATURE 1: the paper really burns away. A noise map decides which spot goes next.
- `client/src/views/Dispatches.jsx:3` FEATURE 1 · burn after reading FEATURE 3 · cover-text view
- `client/src/views/Voice.jsx:6` FEATURE 1: a voice message does not burn. The player CRACKS.

**FEATURE 2**

- `server/src/routes/index.js:58` ---- FEATURE 2: a duress session reaches ONLY the decoy desk --------------
- `server/src/services/auth.js:61` FEATURE 2: the duress password has its own salt and hash
- `server/src/services/auth.js:102` FEATURE 2 · DURESS PASSWORD ("PANIC MODE")
- `server/src/services/decoy.js:2` FEATURE 2 (continued) · THE DECOY DESK
- `client/src/views/Freight.jsx:2` FEATURE 2 · THE DECOY SCREEN (shown after the duress password)
- `client/src/views/Guide.jsx:2` with the real password. A duress session never reaches this page (FEATURE 2).
- `client/src/views/Landing.jsx:6` FEATURE 2 (continued) · THE PUBLIC PAGE GIVES NOTHING AWAY
- `client/src/views/Register.jsx:3` FEATURE 2 · asks for a primary AND a duress password. The form calls

**FEATURE 3**

- `shared/crypto/covertext.js:2` FEATURE 3 · STEGANOGRAPHIC COVER TEXT ("CIPHER-TO-CHATTER")
- `client/src/views/Dispatches.jsx:3` FEATURE 1 · burn after reading FEATURE 3 · cover-text view
- `client/src/views/Dispatches.jsx:140` FEATURE 3: the same ciphertext, written as harmless sentences

**FEATURE 4**

- `server/src/app.js:14` FEATURE 4 · LIVE CRYPTOGRAPHIC INSPECTOR · server half
- `client/src/styles.css:126` Inspector drawer (FEATURE 4)
- `client/src/lib/api.js:2` Live Cryptographic Inspector (FEATURE 4).
- `client/src/views/Inspector.jsx:2` FEATURE 4 · LIVE CRYPTOGRAPHIC INSPECTOR DRAWER · browser half

**FEATURE 5**

- `server/src/services/dispatch.js:36` FEATURE 5 (continued): Crimson hides non-essential dispatches. This works both
- `server/src/services/dossier.js:2` FEATURE 5 · ENCRYPTED FIELD DOSSIER AND DYNAMIC THREAT POSTURE
- `client/src/App.jsx:68` FEATURE 5: the light in the top bar switches my own threat level. It walks
- `client/src/styles.css:2` surface, line and light changes with it. (FEATURE 5, EXTRA 9)
- `client/src/views/Dossier.jsx:3` FEATURE 5 · field dossier and threat level

**FEATURE 6**

- `server/src/mailer.js:12` FEATURE 6: reminder that a dead-man timer is running out. It says nothing secret.
- `server/src/routes/index.js:96` ---- FEATURE 6: dead-man's switch -----------------------------------------
- `server/src/services/contingency.js:2` FEATURE 6 · DEAD-MAN'S SWITCH ("IF I GO DARK")
- `client/src/views/DeadMan.jsx:2` FEATURE 6 · DEAD-MAN'S SWITCH · screen for the operative
- `client/src/views/Lifeline.jsx:1` FEATURE 6: the dead-man timer follows the operative to every page. A strip

**FEATURE 7**

- `server/src/routes/index.js:144` ---- REQUIREMENT 11 + FEATURE 7: handlers only -----------------------------
- `server/src/services/console.js:2` FEATURE 7 · HANDLER COMMAND CONSOLE AND FULL DATABASE MAC AUDIT
- `server/src/services/console.js:70` REQUIREMENT 5 + FEATURE 7: mandatory global key rotation, run in the background
- `server/src/services/console.js:93` FEATURE 7: ONE-CLICK FULL DATABASE MAC AUDIT
- `client/src/views/Console.jsx:2` FEATURE 7 · HANDLER COMMAND CONSOLE

**FEATURE 8**

- `server/src/routes/index.js:155` ---- FEATURE 8: tamper sandbox, only when LAB_MODE=true --------------------
- `server/src/services/lab.js:2` FEATURE 8 · TAMPER-SIMULATION SANDBOX (for the live demo)
- `client/src/views/TamperLab.jsx:2` FEATURE 8 · TAMPER-SIMULATION SANDBOX · screen

## Extra features

**EXTRA 1**

- `server/src/routes/index.js:104` ---- EXTRA 1: split-key directives ----------------------------------------
- `server/src/services/protocol.js:2` EXTRA 1 · SPLIT-KEY DIRECTIVES (the "two-man rule")
- `shared/crypto/shamir.js:2` EXTRA 1 · SHAMIR SECRET SHARING (the "two-man rule" in spy films)
- `client/src/views/Directives.jsx:2` EXTRA 1 · SPLIT-KEY DIRECTIVES (the "two-man rule") · screen

**EXTRA 2**

- `shared/crypto/cryptanalysis.js:2` EXTRA 2 · CRYPTANALYSIS LAB: THE ATTACKS
- `client/src/cinema.css:311` EXTRA 2: the codebreaking room
- `client/src/cinema.css:355` EXTRA 2: tracking and intercepting a signal
- `client/src/lib/Safe.jsx:1` EXTRA 2: the safe. Its dials spin while the attack works. A broken key opens
- `client/src/lib/attackArt.js:1` EXTRA 2: one moving picture for each attack, drawn like an old green screen.
- `client/src/lib/cases.js:1` EXTRA 2: the words of the Analysis lab. Each case has the idea, the mistake,
- `client/src/lib/signals.js:1` EXTRA 2: nine rival stations. Each one made ONE classic mistake. The stations
- `client/src/views/Analysis.jsx:2` EXTRA 2 · CRYPTANALYSIS LAB: THE CODEBREAKING ROOM
- `client/src/views/Analysis.jsx:168` EXTRA 2: the same attack (Pollard's rho) on growing RSA numbers
- `client/src/views/Analysis.jsx:185` EXTRA 2: a person against the clock

**EXTRA 3**

- `server/src/routes/index.js:118` ---- EXTRA 18 + 3: picture drops and signed pictures ------------------------
- `server/src/services/drops.js:100` EXTRA 3 + 6 · SIGNED PICTURES
- `shared/crypto/pixels.js:2` EXTRA 3 · HIDDEN PICTURES: THE ENGINE
- `shared/crypto/pixels.js:112` EXTRA 3 (continued): brightness of 8 x 6 areas. It is signed together with the
- `client/src/cinema.css:285` EXTRA 3: the darkroom
- `client/src/lib/Print.jsx:1` EXTRA 3: one photo on the workbench, with a magnifying glass, a beforeafter
- `client/src/lib/covers.js:1` EXTRA 3: the pictures that carry a message. Every cover is painted here from a
- `client/src/views/ImageDrop.jsx:2` EXTRA 3 · IMAGE DROP: THE DARKROOM

**EXTRA 4**

- `client/src/views/Dispatches.jsx:150` EXTRA 4: NUMBERS STATION. Reads the ciphertext aloud like the shortwave

**EXTRA 5**

- `server/src/audit.js:2` EXTRA 5 · HASH-CHAINED BLACK BOX LEDGER

**EXTRA 6**

- `server/src/services/dispatch.js:170` EXTRA 6: the author's ECDSA seal
- `server/src/services/drops.js:43` EXTRA 6: the author's ECDSA seal covers the place, the cover and the film
- `server/src/services/drops.js:100` EXTRA 3 + 6 · SIGNED PICTURES
- `shared/crypto/ecc.js:3` EXTRA 6 · ECDSA "wax seals" on curve secp256k1, from scratch.

**EXTRA 7**

- `server/src/services/lab.js:62` EXTRA 7 · SESSION HIJACK SIMULATOR
- `client/src/views/TamperLab.jsx:3` EXTRA 7 · session hijack simulator

**EXTRA 8**

- `server/src/services/console.js:118` EXTRA 8 · LIVE OPERATIONS GLOBE: stations and signal routes
- `client/src/lib/Globe.jsx:2` EXTRA 8 · LIVE OPERATIONS GLOBE (drawn from scratch on a canvas)

**EXTRA 9**

- `client/src/cinema.css:2` Colours still follow the threat level. (EXTRA 9)
- `client/src/styles.css:2` surface, line and light changes with it. (FEATURE 5, EXTRA 9)

**EXTRA 10**

- `server/src/routes/index.js:113` ---- EXTRA 10: missions on the city maps ------------------------------------
- `server/src/services/mission.js:2` EXTRA 10 · CITY MISSIONS (opened by clicking a station on the globe)
- `client/src/cinema.css:132` City mission map (EXTRA 10)
- `client/src/views/CityMap.jsx:2` EXTRA 10 · CITY MISSION MAP · opens from a station on the globe

**EXTRA 11**

- `server/src/services/dispatch.js:142` EXTRA 11 · ENCRYPTED PHOTO ATTACHMENTS
- `client/src/lib/photo.js:1` EXTRA 11, browser half: draws the chosen picture again at a small size.
- `client/src/views/Dispatches.jsx:4` EXTRA 11 · photos EXTRA 12 · replies and read receipts

**EXTRA 12**

- `server/src/services/dispatch.js:195` EXTRA 12 · SECRET CONVERSATIONS (replies) AND READ RECEIPTS
- `client/src/views/Dispatches.jsx:4` EXTRA 11 · photos EXTRA 12 · replies and read receipts
- `client/src/views/Dispatches.jsx:119` EXTRA 12: the conversation under a dispatch

**EXTRA 13**

- `server/src/services/dispatch.js:236` EXTRA 13 · FLASH PRIORITY
- `client/src/views/Flash.jsx:1` EXTRA 13 · FLASH PRIORITY · the alarm that takes over the screen

**EXTRA 14**

- `server/src/services/contingency.js:42` EXTRA 14 · DURESS CHECK-IN
- `server/src/services/contingency.js:65` EXTRA 14 (continued) · THE DURESS PIN LOCKS THE LETTERS
- `client/src/views/DeadMan.jsx:3` EXTRA 14 · duress check-in with a second PIN
- `client/src/views/DeadMan.jsx:34` EXTRA 14: with a PIN, the letters come from the server only after the PIN.
- `client/src/views/DeadMan.jsx:79` EXTRA 14: one keypad for both PINs. Nothing here shows which one was typed.

**EXTRA 15**

- `server/src/services/contingency.js:179` EXTRA 15 · HEARTBEAT WALL: every operative of this handler, worst first
- `client/src/views/Wall.jsx:1` EXTRA 15 · HEARTBEAT WALL (the handler watches all operatives at once)

**EXTRA 16**

- `server/src/services/protocol.js:12` Handlers seal orders. EXTRA 16: operatives can ask for a decision and
- `server/src/services/protocol.js:128` EXTRA 16 (continued): each holder signs the opened order with ECDSA. This
- `client/src/views/Directives.jsx:5` EXTRA 16 · operatives ask chosen agents for a decision

**EXTRA 17**

- `server/src/routes/index.js:44` EXTRA 17: forgot password
- `server/src/services/auth.js:177` EXTRA 17 · FORGOT PASSWORD
- `client/src/views/Forgot.jsx:2` EXTRA 17 · FORGOT PASSWORD SCREEN

**EXTRA 18**

- `server/src/kmm.js:148` EXTRA 18 + 20: the signature stays valid, because it covers the plain text
- `server/src/models.js:31` EXTRA 18: the big part (cover and hidden bits) is kept apart, so that lists stay fast.
- `server/src/seed.js:67` EXTRA 18: a picture is waiting for Raven. Real passphrase: blue-heron-42. The other one, sunny-days-7, shows a harmless text.
- `server/src/routes/index.js:118` ---- EXTRA 18 + 3: picture drops and signed pictures ------------------------
- `server/src/services/drops.js:2` EXTRA 18 · PICTURE DROPS
- `client/src/views/CityMap.jsx:37` EXTRA 18: pictures that wait in this city
- `client/src/views/ImageDrop.jsx:5` EXTRA 18: leave the picture for an agent. EXTRA 19: enemy scanner.
- `client/src/views/ImageDrop.jsx:44` EXTRA 18: photos hanging on a string. Pictures left for me, and pictures I left.
- `client/src/views/ImageDrop.jsx:115` EXTRA 18: leave the finished picture in a city for one agent

**EXTRA 19**

- `shared/crypto/pixels.js:122` EXTRA 19 · ENEMY SCANNER (steganalysis)
- `client/src/views/ImageDrop.jsx:5` EXTRA 18: leave the picture for an agent. EXTRA 19: enemy scanner.
- `client/src/views/ImageDrop.jsx:172` EXTRA 19: the scanner plays the enemy. It gets only the picture, no passphrase.

**EXTRA 20**

- `server/src/kmm.js:148` EXTRA 18 + 20: the signature stays valid, because it covers the plain text
- `server/src/models.js:34` EXTRA 20: tickets. The route, seat and cover name are inside the ciphertext.
- `server/src/routes/index.js:137` ---- EXTRA 20: transport ----------------------------------------------------
- `server/src/services/dossier.js:27` EXTRA 20: a station changes only by landing there. Typing a city is not enough.
- `server/src/services/transport.js:2` EXTRA 20 · TRANSPORT
- `shared/travel.js:1` EXTRA 20: airports, planes and seats. The server and the browser use the same
- `client/src/cinema.css:333` EXTRA 20: transport
- `client/src/lib/Globe.jsx:22` EXTRA 20: where the plane is at this moment, and the drawing of the plane
- `client/src/lib/Globe.jsx:78` if (fp) EXTRA 20: the camera follows the plane, close at the start and at the end
- `client/src/lib/sound.js:22` EXTRA 20: a soft engine. Gives back a function that stops it.
- `client/src/views/CityMap.jsx:47` EXTRA 20 city !== me.sector && divbutton onClick=() = go('transport', to: city )Fly to citybuttondiv
- `client/src/views/Flight.jsx:2` EXTRA 20 · THE FLIGHT
- `client/src/views/Transport.jsx:2` EXTRA 20 · TRANSPORT · departure board, ticket and passport

**EXTRA 21**

- `server/src/models.js:36` EXTRA 21: which mission an agent chose, and how far they are.
- `server/src/routes/index.js:126` ---- EXTRA 21: mission offers and field work ---------------------------------
- `server/src/services/field.js:2` EXTRA 21 · MISSION OFFERS, BRIEFING AND FIELD WORK
- `server/src/services/mission.js:29` EXTRA 21: "sealed" means that the agent must first hear the briefing in the city.
- `server/src/services/missionPool.js:1` EXTRA 21: the missions that headquarters offers. A and B are places of the city
- `client/src/cinema.css:364` EXTRA 21: missions
- `client/src/lib/mapThumb.js:1` EXTRA 21: small pictures of the city maps, painted once and then remembered.
- `client/src/views/Briefing.jsx:1` EXTRA 21 · THE BRIEFING: a tape in a dark room. Told only in the city.
- `client/src/views/Missions.jsx:2` EXTRA 21 · MISSIONS · choose, travel, hear the briefing, do it
- `client/src/views/Situation.jsx:22` EXTRA 21 ops && div className="job5"smallops.job ? `Your mission, $ops.job.city` : 'You have no mission'smallops.job && strongops.job.namestrongbutton onClick=() = go('missions')!ops.job ? 'See the offers' : ops.job.status === 'briefed' ? 'Continue the mission' : ops.job.here ? 'Hear the briefing' : 'Open the mission'buttondiv

**EXTRA 22**

- `server/src/services/dispatch.js:112` EXTRA 22: a voice message is a dispatch with the recipe of a false voice. It is
- `shared/voices.js:1` EXTRA 22: the masks for voice messages. A mask is only a recipe: pitch, speed
- `client/src/cinema.css:381` EXTRA 22: voice messages
- `client/src/lib/Shatter.jsx:1` EXTRA 22 · CRACKING: what burning is for a letter. First the glass cracks,
- `client/src/lib/sound.js:32` EXTRA 22: background noise for voice messages, and breaking glass.
- `client/src/lib/voice.js:1` EXTRA 22: the browser speaks the decrypted text with a voice that is installed
- `client/src/views/Voice.jsx:2` EXTRA 22 · MASKED VOICE MESSAGES

**EXTRA 23**

- `server/src/config.js:13` mapsKey: env('GOOGLE_MAPS_KEY', '').trim(), EXTRA 23: Google Maps, may stay empty
- `server/src/routes/index.js:133` ---- EXTRA 23: God's eye. A browser key is not a secret, but only a signed-in
- `shared/places.js:1` EXTRA 23: places that open with one click. [name, city, latitude, longitude]
- `client/src/cinema.css:393` EXTRA 23: God's eye, real Google Maps
- `client/src/lib/googleMaps.js:1` EXTRA 23: loads the official Google Maps JavaScript API, once, with the key
- `client/src/views/GodsEye.jsx:2` EXTRA 23 · GOD'S EYE · real Google satellite map and Street View
