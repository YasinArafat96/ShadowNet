# Setup

## 1. Install the programs

| Program | Why | Check |
|---|---|---|
| [Node.js 22 LTS](https://nodejs.org) | Runs the server and builds the website | `node --version` |
| [MongoDB Community Server](https://www.mongodb.com/try/download/community) | The database. On Windows, install it as a service | Windows: **Services**, **MongoDB Server**, **Running** |
| [Git](https://git-scm.com) | Downloads the project | `git --version` |

## 2. Prepare the project

```bash
git clone https://github.com/YasinArafat96/shadownet.git
cd shadownet
npm install
npm run setup
```

`npm run setup` creates the file `.env` with strong random secrets and shows the password of the handler `control`. Write it down. The passwords are also in `.env`.

Open `.env` and replace the example address in these two lines with your own:

```ini
GMAIL_USER=your.address@gmail.com
HANDLER_EMAIL=your.address@gmail.com
```

Do this **before** the next step, because the sample accounts use this address.

## 3. Fill the database and start

```bash
npm run seed:demo
npm run doctor
npm run dev
```

The website opens at <http://127.0.0.1:5173>. Next time you only need `npm run dev`.

## Email codes with Gmail (optional)

Without this, the codes are printed in the terminal window.

1. Turn on **2-Step Verification** at <https://myaccount.google.com/security>.
2. Open <https://myaccount.google.com/apppasswords>, type a name and press **Create**.
3. Put the 16 letters in `.env` after `GMAIL_APP_PASSWORD=`. This is not your normal password.
4. Restart the server.

Codes for the sample agents arrive in the same inbox, because their addresses look like `yourname+raven@gmail.com`.

## Google Maps (optional)

God's eye works without a key in a simple version. For the full version:

1. Open <https://console.cloud.google.com> and make a project. Google asks for a billing account.
2. In **APIs & Services > Library**, switch on **Maps JavaScript API** and **Geocoding API**.
3. In **Credentials**, choose **Create credentials > API key**.
4. Open the key. Under **Website restrictions** add `http://127.0.0.1:5173/*` and `http://localhost:5173/*`. Under **API restrictions** choose only the two APIs.
5. Put it in `.env` after `GOOGLE_MAPS_KEY=` and start `npm run dev` again.

## Settings in `.env`

| Name | Meaning |
|---|---|
| `PORT` | Port of the server, normally 5000 |
| `MONGO_URI` | Address of the database |
| `MASTER_SECRET`, `MASTER_SALT` | Made by `npm run setup`. **If you lose or change them, the data in the database can never be read again** |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | The account that sends the codes |
| `HANDLER_EMAIL`, `HANDLER_PASSWORD`, `HANDLER_DURESS` | The first handler |
| `LAB_MODE` | `true` shows the crypto inspector and the tamper lab |
| `LOGIN_LIMIT` | Sign-in requests allowed each minute from one address |
| `GOOGLE_MAPS_KEY` | Optional key for God's eye |

Never upload `.env`. It is already listed in `.gitignore`.

## Several people at once

One browser can hold one signed-in person. To play several agents, use a different browser for each one, or private windows.

## Problems and solutions

Run `npm run doctor` first. It explains most problems.

| Message | Solution |
|---|---|
| MongoDB is not reachable | Start the MongoDB service. On Windows: **Services**, **MongoDB Server**, **Start** |
| Port 5000 is in use | Change `PORT` in `.env` and the number 5000 in `client/vite.config.js` |
| MASTER_SECRET / MASTER_SALT missing | Run `npm run setup` |
| Too many attempts | Wait one minute, or raise `LOGIN_LIMIT` |
| No email arrives | Check the app password and the spam folder |
| A bar about motion appears | Press **Turn animations on** |

`npm run reset` erases the database and makes the sample network again.
