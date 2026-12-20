# Hospital Management System (HMS)

University project. MERN stack: MongoDB + Mongoose, Express, React (Vite) + MUI, Node.

**Current status: Phase 1 complete** — foundation, authentication, RBAC and deploy config.

## Structure

```
/server    Express API (routes -> controllers -> services -> models)
/client    React SPA (Vite + MUI)
```

## Prerequisites

- Node.js 18+
- MongoDB — a local server, or a MongoDB Atlas cluster

## Setup

### Server

```bash
cd server
npm install
cp .env.example .env     # then edit .env
npm run seed             # creates one demo user per role
npm run dev              # http://localhost:5000
```

Server environment variables:

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development` or `production` |
| `PORT` | API port (default 5000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string — change before deploying |
| `JWT_EXPIRES_IN` | Token lifetime (default `8h`) |
| `CLIENT_ORIGIN` | Allowed CORS origin(s), comma-separated |
| `SEED_PASSWORD` | Password given to every seeded demo user |

### Client

```bash
cd client
npm install
npm run dev              # http://localhost:5173
```

The client always calls `/api` on its own origin: Vite proxies it to the server in
development, and Netlify redirects it to Render in production. No API URL needed in
either case.

## Demo accounts

Created by `npm run seed`. Password for all of them is `SEED_PASSWORD` (`Demo@1234` by default).

| Username | Role |
|---|---|
| `admin` | Administrator |
| `doctor` | Doctor |
| `nurse` | Nurse |
| `receptionist` | Receptionist |
| `lab` | Lab Technician |
| `pharmacist` | Pharmacist |
| `accountant` | Accountant |

Fake data only. The seed refuses to run when `NODE_ENV=production`.

## API (Phase 1)

| Method | Route | Access |
|---|---|---|
| GET | `/api/health` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/logout` | Public |
| GET | `/api/auth/me` | Authenticated |

Login sets a JWT in an httpOnly cookie. Later phases add role-gated routes using
`authorize(...roles)`.

## Security notes

- Passwords hashed with bcrypt; `passwordHash` is never returned by the API.
- JWT stored in an httpOnly cookie, so page scripts cannot read it.
- Login returns the same message for an unknown user and a wrong password, so the
  endpoint cannot be used to discover valid usernames.
- `active: false` is checked on every request, so deactivating a user ends their
  existing session immediately rather than at token expiry.
- Every route is authorised server-side. Hiding sidebar items is cosmetic only.

## Deployment

**Server (Render):** root directory `server`, build `npm install`, start `npm start`.
Set all server environment variables, with `NODE_ENV=production` and `CLIENT_ORIGIN`
pointing at the Netlify URL.

**Client (Netlify):** base directory `client`, build `npm run build`, publish `client/dist`.
In [client/netlify.toml](client/netlify.toml), replace `REPLACE-WITH-RENDER-APP` with the
real Render hostname.

Never commit `.env`.
