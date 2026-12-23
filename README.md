<div align="center">

# 🏥 Hospital Management System

A web app that runs a hospital's day: patients, appointments, consultations, lab, pharmacy, admissions and billing, each handled by the right staff role.

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![MUI](https://img.shields.io/badge/MUI-6-007FFF?logo=mui&logoColor=white)

<img src="docs/screenshots/prescription-queue.png" alt="The pharmacy's prescription queue" width="900">

</div>

## What it does

- **Patients and appointments:** register patients, book visits, check them in
- **Consultations:** doctors record diagnoses and prescriptions, and order lab tests
- **Laboratory and pharmacy:** process test results, dispense medicines, track stock
- **Admissions:** assign beds, transfer and discharge patients
- **Billing:** one invoice per visit, built automatically, with payments and PDF receipts
- **Reports, staff and audit log:** for the administrator

Seven roles (admin, doctor, nurse, receptionist, lab, pharmacist, accountant) each see only what they need.

## Run it locally

```bash
# terminal 1, from the project folder
cd server
npm install
cp .env.example .env    # add your MongoDB address and a secret
npm run seed            # demo data (add -- --force for a database that is not on this computer)
npm run dev

# terminal 2, from the project folder
cd client
npm install
npm run dev             # open http://localhost:5173
```

## Demo accounts

`admin`, `doctor`, `nurse`, `receptionist`, `lab`, `pharmacist` and `accountant`, all with the password set by `SEED_PASSWORD` (`Demo@1234` by default). More doctors are `doctor2` to `doctor6`.

> **For demonstration only.** All accounts share one password and all data is fictional. Set a strong `SEED_PASSWORD` and reseed before anyone else can reach the site, and never use these accounts for real patients.

---

<details>
<summary><b>Features in detail</b></summary>

| Area | What you can do |
|---|---|
| Patients | Register (IDs like `PT-0001`), search, edit, view history |
| Doctors | Departments, weekly hours, consultation fees |
| Appointments | Free-slot booking, check-in, reschedule, cancel; double booking is impossible |
| Consultations | Vitals, diagnosis, notes, prescriptions; final records are read-only apart from addenda |
| Laboratory | Test catalogue, worklist by status, sample collection, results that cannot be changed once saved |
| Pharmacy | Stock with low-stock and expiry alerts, restocking, prescription queue, dispensing |
| Admissions | Wards and beds, live bed board, admit, transfer, discharge, nightly charges |
| Billing | Invoices built from the visit, partial payments, discounts, voids, invoice and receipt PDFs |
| Dashboard | Each role's figures, work queues and quick actions |
| Reports | Patients, appointments and revenue for any dates, with CSV export |
| Staff and audit | Employee records; an audit log that cannot be edited |

</details>

<details>
<summary><b>Tech stack and architecture</b></summary>

React 18, Vite and Material UI in the browser; Node.js and Express on the server; MongoDB Atlas through Mongoose. Sign-in uses a JWT in an httpOnly cookie, with bcrypt-hashed passwords.

```mermaid
flowchart LR
    B[Browser] -->|HTTPS| N[Netlify<br/>React app]
    N -->|/api proxied| R[Render<br/>Express API]
    R --> M[(MongoDB Atlas)]
```

Inside the server, every request passes through routes (sign-in check, role check, validation, audit), then controllers, services (the business rules) and models.

</details>

<details>
<summary><b>Who can do what</b></summary>

| | Admin | Doctor | Nurse | Receptionist | Lab | Pharmacist | Accountant |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Patients | manage | view | manage | manage | view | view | view |
| Appointments | manage | own | view | manage | | | |
| Medical records | view | write | vitals | | | | |
| Admissions | view | request, discharge | transfer, discharge | admit, discharge | | | |
| Laboratory | view, tests | order | | | process, tests | | |
| Pharmacy | dispense | view stock | | | | dispense | |
| Billing | view | | | invoice, pay | | | full |
| Reports | all | | | patients, appointments | | | revenue |
| Departments, wards, staff, audit | manage | | | | | | |

Every rule is enforced by the server. The full list of endpoints and roles is in [docs/API.md](docs/API.md).

</details>

<details>
<summary><b>Local setup in detail</b></summary>

**You need** Node.js 20 or newer, and a MongoDB database: a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, or MongoDB on your computer.

**Settings** go in `server/.env` (copy `server/.env.example`):

| Setting | Needed | What it is |
|---|:-:|---|
| `MONGO_URI` | ✅ | Database address, ending in `/hms` |
| `JWT_SECRET` | ✅ | A random string of at least 32 characters |
| `CLIENT_ORIGIN` | in production | The app's address, e.g. `http://localhost:5173` |
| `NODE_ENV` | | `development` locally, `production` when deployed |
| `PORT` | | Server port, default `5000` |
| `JWT_EXPIRES_IN` | | Session length, default `1h` |
| `SEED_PASSWORD` | | Password for every demo account, default `Demo@1234` |
| `LOGIN_LIMIT_PER_ACCOUNT`, `LOGIN_LIMIT_PER_IP` | | Failed sign-ins allowed per 15 minutes, default 10 and 50 |
| `DNS_SERVERS` | | Only if connecting to Atlas fails with `querySrv ECONNREFUSED`, e.g. `8.8.8.8,1.1.1.1` |

**Install, load data and run:**

```bash
cd server
npm install
npm run seed            # local database
npm run seed -- --force # any other database, e.g. Atlas (it deletes that data first)
npm run dev             # API on http://localhost:5000

cd client
npm install
npm run dev             # app on http://localhost:5173
```

The seed refuses to touch a database that is not on your computer, or any database when `NODE_ENV=production`, unless you add `--force`.

</details>

<details>
<summary><b>Deployment (Netlify + Render + Atlas)</b></summary>

1. **Atlas:** create a cluster and a database user. Under **Network Access**, allow `0.0.0.0/0`, because Render's free tier has no fixed address. Also allow your own IP, so you can load data.
2. **Render (server):** root `server`, build `npm install`, start `npm start`. Set `NODE_ENV=production`, `NODE_VERSION=20`, `MONGO_URI`, a fresh `JWT_SECRET` and `CLIENT_ORIGIN` (the Netlify address). The server refuses to start if a required setting is missing.
3. **Netlify (client):** base `client`, build `npm run build`, publish `client/dist`. In `client/netlify.toml`, replace `REPLACE-WITH-RENDER-APP` with your Render name. That file forwards `/api` to Render, so the browser only ever talks to one site and the sign-in cookie works.
4. **Load data** from your computer: `npm run seed -- --force`, with a strong `SEED_PASSWORD`.
5. **Before a demo,** open `https://YOUR-API.onrender.com/api/health`: the free server sleeps and needs about a minute to wake.

Full guide: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Tickable version: [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).

</details>

<details>
<summary><b>Project structure and scripts</b></summary>

```
client/src/    api/  auth/  components/  config/  hooks/  pages/ (one folder per module)
server/        constants/  middleware/  models/  routes/  controllers/  services/
               validators/  scripts/rbac-check.js  seed.js
docs/          guides, compliance, API reference, screenshots
```

| Where | Command | Does |
|---|---|---|
| server | `npm run dev` | Start the API with auto-restart |
| server | `npm start` | Start the API |
| server | `npm run seed` | Reset the database and load demo data |
| server | `npm run rbac` | Check every role against every key endpoint |
| client | `npm run dev` | Start the app |
| client | `npm run build` | Build for production |

</details>

<details>
<summary><b>Known limitations</b></summary>

- **No password change or reset, and no screen to manage user accounts.** Accounts come from the seed.
- **No automatic backups.** The free Atlas tier has none; see [docs/BACKUP_AND_RECOVERY.md](docs/BACKUP_AND_RECOVERY.md).
- **The free server sleeps,** and the app shows no "waking up" message; the first sign-in can take about a minute.
- **Not built:** attendance and leave, document uploads, an appointment calendar, PDF lab reports, and pharmacy, lab and staff reports.
- **Lab, pharmacy and accounts staff can see patients' contact details,** though never their medical records.
- **Uses MongoDB** rather than the SQL databases in the specification, to fit the MERN stack.
- **No automated test suite** beyond the role check script.

Full list: [docs/COMPLIANCE.md](docs/COMPLIANCE.md) and [docs/FUTURE_WORK.md](docs/FUTURE_WORK.md).

</details>

## Documentation

| | |
|---|---|
| [User guide](docs/USER_GUIDE.md) | What each role can do, step by step |
| [Demo script](docs/DEMO_SCRIPT.md) | A five-minute walkthrough with the demo data |
| [Deployment](docs/DEPLOYMENT.md) and [release checklist](docs/RELEASE_CHECKLIST.md) | Going live |
| [API reference](docs/API.md) | All 96 endpoints and who may call them |
| [Compliance](docs/COMPLIANCE.md) | Every requirement in the specification, and its status |
| [Security](docs/SECURITY.md) | Controls in place and known gaps |
| [Backup and recovery](docs/BACKUP_AND_RECOVERY.md) | Backup plan and restore steps |
| [Future work](docs/FUTURE_WORK.md) | What comes next |
| [Screenshots](docs/SCREENSHOTS.md) | Capture list for the report |

---

<sub>University project. All patient and staff data is fictional.</sub>
