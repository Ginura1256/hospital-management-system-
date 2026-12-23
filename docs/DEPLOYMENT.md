# Deployment Environment Variables

Reference for the Phase 8 deploy: **Netlify** (client) → **Render** (server) → **MongoDB Atlas**.

> This file contains no secrets. Fill the real values straight into each provider's
> dashboard. Never commit a populated `.env`.

---

## 1. MongoDB Atlas

| Step | Setting |
| --- | --- |
| Cluster tier | M0 (free) |
| Database user | Read and write to any database |
| Network access | `0.0.0.0/0` — Render's free tier has no fixed egress IP |
| Database name | `hms` |

Connection string format — note `hms` sits **before** the `?`:

```
mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/hms?retryWrites=true&w=majority
```

If the password contains `@ : / ? # [ ] %`, percent-encode it or the URI will not parse.

---

## 2. Render — server

**Service settings**

| Field | Value |
| --- | --- |
| Root directory | `server` |
| Build command | `npm install` |
| Start command | `npm start` |
| Health check path | `/api/health` |

**Environment variables**

| Key | Value | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | **Required.** Without it the auth cookie is sent without `Secure` and the error handler leaks stack traces. |
| `PORT` | *(leave unset)* | Render injects this. `index.js` already reads it. |
| `MONGO_URI` | *(Atlas string from step 1)* | |
| `JWT_SECRET` | *(see below)* | |
| `JWT_EXPIRES_IN` | `1h` | |
| `CLIENT_ORIGIN` | `https://YOUR-SITE.netlify.app` | Comma-separate for multiple origins. No trailing slash. |
| `SEED_PASSWORD` | *(omit)* | Only needed if you deliberately seed demo data. |
| `DNS_SERVERS` | *(omit)* | Leave unset on Render. Only for a machine where connecting fails with `querySrv ECONNREFUSED` (see section 8). |

**`JWT_SECRET`** — generate a fresh one and paste it straight into Render. Never store it
in this repository:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Anyone holding this value can forge a login token for any role, including `admin`.

---

## 3. Netlify — client

**Build settings**

| Field | Value |
| --- | --- |
| Base directory | `client` |
| Build command | `npm run build` |
| Publish directory | `client/dist` |

**Environment variables**

| Key | Value |
| --- | --- |
| `VITE_API_BASE_URL` | `/api` |

The client always calls `/api` on its own origin. `netlify.toml` proxies that to Render.

**Required edit to [`client/netlify.toml`](../client/netlify.toml)** — replace the placeholder:

```toml
to = "https://REPLACE-WITH-RENDER-APP.onrender.com/api/:splat"
```

with your real Render hostname. Leave the redirect order unchanged: the `/api/*` rule
must stay above the SPA catch-all, or API calls get served `index.html`.

---

## 4. Seeding production

`server/seed.js` **deletes every document** in users, departments, doctors, patients and
counters before inserting. It refuses to run when `NODE_ENV=production`.

To seed the Atlas database once for the demo, run it from your machine with the Atlas
URI, not on Render:

```bash
cd server
MONGO_URI="<atlas-uri>" SEED_PASSWORD="<demo-password>" npm run seed
```

Use a different `SEED_PASSWORD` than the local `Demo@1234`, since the deployed app is
reachable by anyone with the URL.

---

## 5. Deploy order

1. Atlas cluster, user, network access
2. Render service — deploy, then confirm `https://your-app.onrender.com/api/health`
   returns `db: "connected"`
3. Put the Render hostname into `netlify.toml`
4. Netlify deploy
5. Set `CLIENT_ORIGIN` on Render to the live Netlify URL, redeploy
6. Seed Atlas from your machine
7. Log in on the live site

Steps 2 and 5 are circular — each service needs the other's URL. Deploy Render first
with `CLIENT_ORIGIN` as a placeholder, then correct it once Netlify is live.

---

## 6. If login succeeds but every later request returns 401

The cookie is not being stored or returned. In order of likelihood:

1. `NODE_ENV` is not `production` on Render → cookie lacks `Secure`, browser drops it
   over HTTPS
2. `CLIENT_ORIGIN` does not exactly match the Netlify URL → CORS rejects the credentialed
   request
3. The `netlify.toml` placeholder was never replaced, or the `/api/*` rule sits below the
   catch-all

Check the browser devtools Application → Cookies pane for an `hms_token` cookie on the
Netlify domain. If it is absent, the problem is 1 or 2.

---

## 7. Free-tier behaviour

Render free services sleep after about 15 minutes idle; the next request takes roughly
50 seconds while the container restarts. Open the site a minute before any demo.

---

## 8. Connecting to Atlas from a development machine

Read the error first; each points somewhere different.

| Error | Cause | Fix |
| --- | --- | --- |
| `querySrv ECONNREFUSED _mongodb._tcp...` | Node cannot look up the cluster. On some Windows machines Node is handed `127.0.0.1` as its DNS server (left behind by a VPN, proxy or filter) while the browser and `nslookup` work fine. | Add `DNS_SERVERS=8.8.8.8,1.1.1.1` to `server/.env`. Check what Node sees with `node -e "console.log(require('dns').getServers())"`. |
| `bad auth : Authentication failed` | The cluster was reached, but the user/password pair is wrong. | Use the **database user** from Security → Database Access, not the Atlas website login. Reset its password (letters and digits only), wait for "Deploying" to finish. |
| `Server selection timed out` / `Could not connect to any servers` | Your IP is not allowed. | Security → Network Access → Add Current IP Address. |

The database name is the path segment after the host: `...mongodb.net/hms?...`. Without
it the driver uses a database called `test`. MongoDB creates `hms` on the first write;
`npm run seed` is that first write.

`npm run seed` empties every collection in the database it points at (except the audit
log). With `server/.env` pointing at Atlas, that is the shared database.
