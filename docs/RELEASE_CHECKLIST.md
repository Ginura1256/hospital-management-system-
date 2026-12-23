# Release checklist

Tick each line in order. Details for every step are in [DEPLOYMENT.md](DEPLOYMENT.md).

## 1. MongoDB Atlas

- [ ] Cluster running; database user created with **Read and write to any database**
- [ ] **Network Access** includes `0.0.0.0/0` (Render has no fixed address) and your own IP (for seeding and backups)
- [ ] Connection string ends in **`/hms`** before the `?`
- [ ] A backup taken before going live (see [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md))

## 2. Render (server)

- [ ] Root directory `server`, build `npm install`, start `npm start`, health check path `/api/health`
- [ ] `NODE_ENV` = `production`
- [ ] `NODE_VERSION` = `20` or later
- [ ] `MONGO_URI` = the Atlas string ending in `/hms`
- [ ] `JWT_SECRET` = a **freshly generated** value, 32+ characters, used nowhere else
- [ ] `JWT_EXPIRES_IN` = `1h`
- [ ] `CLIENT_ORIGIN` = the exact Netlify address, `https://...netlify.app`, no trailing slash
- [ ] `DNS_SERVERS` and `SEED_PASSWORD` are **not** set
- [ ] Deploy succeeded, and the log shows `MongoDB connected: hms` and `Server listening`. If it says "Refusing to start", fix the variable it names.

## 3. Netlify (client)

- [ ] In `client/netlify.toml`, `REPLACE-WITH-RENDER-APP` replaced with the real Render name, committed and pushed
- [ ] Base directory `client`, build `npm run build`, publish `client/dist`
- [ ] `VITE_API_BASE_URL` = `/api` (not the Render address)
- [ ] Deploy succeeded
- [ ] Back on Render, `CLIENT_ORIGIN` updated to this Netlify address and the server redeployed

## 4. Health

- [ ] `https://YOUR-API.onrender.com/api/health` shows `"status":"ok"` and `"db":"connected"`
- [ ] `https://YOUR-SITE.netlify.app/api/health` shows the same (this proves the proxy works)
- [ ] `https://YOUR-SITE.netlify.app/dashboard` loads the app, not a Netlify 404 (this proves page refreshes work)

## 5. Demo data

- [ ] A strong `SEED_PASSWORD` set in your local `server/.env` (not `Demo@1234`)
- [ ] `npm run seed -- --force` run from your machine against Atlas, ending in the demo-accounts table
- [ ] Demo password written down somewhere safe for the demo

## 6. Sign in as every role

- [ ] `admin`
- [ ] `doctor`
- [ ] `nurse`
- [ ] `receptionist`
- [ ] `lab`
- [ ] `pharmacist`
- [ ] `accountant`
- [ ] A wrong password is refused, and the sign-in cookie in the browser's dev tools shows **HttpOnly** and **Secure**

## 7. Key workflows on the live site

- [ ] Receptionist books an appointment and checks the patient in
- [ ] Doctor opens the consultation, orders a test, finalises
- [ ] Lab collects the sample and enters the result
- [ ] Pharmacist dispenses, and the stock count falls
- [ ] Receptionist admits a waiting patient to a bed; the bed board updates
- [ ] Accountant creates an invoice, takes a payment, opens the receipt PDF
- [ ] Admin downloads a report CSV and sees all of the above in the audit log
- [ ] As `lab`, opening `/billing` shows **Not allowed**
- [ ] From `server/`, run the role check against the live site with your demo password, and it ends in **all cells PASS**:
  - bash: `SEED_PASSWORD='your-demo-password' npm run rbac -- https://YOUR-SITE.netlify.app/api`
  - PowerShell: `$env:SEED_PASSWORD='your-demo-password'; npm run rbac -- https://YOUR-SITE.netlify.app/api`
- [ ] Reseed (`npm run seed -- --force`) so the demo starts from clean data

## 8. On demo day

- [ ] **Wake the server two minutes before:** open the health URL and wait for `"db":"connected"`
- [ ] Open the site and sign out
- [ ] [DEMO_SCRIPT.md](DEMO_SCRIPT.md) open on a second screen
- [ ] Each role's sign-in ready (same demo password for all)
