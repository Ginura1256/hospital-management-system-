<div align="center">

# 🏥 Hospital Management System

**A full-stack hospital management web app covering the patient journey, from registration and appointments through consultation, laboratory, pharmacy and admission to billing, with access control for seven staff roles.**

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![MUI](https://img.shields.io/badge/MUI-6-007FFF?logo=mui&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)

<img src="docs/screenshots/prescription-queue.png" alt="Prescription queue: finalised consultations with medicines still to hand over, each line with a Dispense button" width="900">

<sub>The pharmacy's prescription queue. Every name and record shown is fake seed data.</sub>

</div>

---

## Contents

- [Highlights](#-highlights)
- [Modules](#-modules)
- [Who can do what](#-who-can-do-what)
- [Tech stack and architecture](#-tech-stack-and-architecture)
- [Getting started](#-getting-started)
- [Demo accounts and a guided tour](#-demo-accounts-and-a-guided-tour)
- [API overview](#-api-overview)
- [Security](#-security)
- [Testing](#-testing)
- [Project structure](#-project-structure)
- [Deployment](#-deployment)
- [Project status](#-project-status)

---

## ✨ Highlights

- **One patient journey, end to end.** A receptionist books the visit, a doctor writes the consultation and orders tests, the lab reports results, the pharmacy dispenses, a bed is assigned if needed, and the bill builds itself from all of it.
- **Seven roles, each enforced on the server.** Every API route checks the caller's role, and hiding a button is only a convenience on top of that. A test script checks all 62 endpoints against every role on each run.
- **Rules held by the database itself.** Unique indexes and single-step atomic updates make it impossible to double-book a slot, bill a visit twice, put two patients in one bed, dispense a prescription twice or overpay an invoice, even when people act at the same moment.
- **Clinical privacy by design.** Lab, pharmacy, billing and admissions screens never receive diagnoses or notes, because those parts of the system never load them in the first place.
- **Money handled exactly.** All amounts are stored as whole cents and every total is computed on the server.
- **Everything is audited.** Sign-ins, every change, every record viewed, every export and every refused request is written to an audit log that cannot be edited or deleted.

## 🧩 Modules

| Module | What it does |
|---|---|
| **Users & roles** | Sign-in with a secure cookie; seven fixed roles; sessions end at once when an account is deactivated |
| **Patients** | Registration with generated IDs (`PT-0001`), search, soft delete |
| **Doctors & departments** | Doctor profiles with weekly availability and consultation fees |
| **Appointments** | Free-slot lookup, booking, check-in, reschedule, cancel; double booking blocked by the database |
| **Medical records** | Consultation notes, vitals, diagnosis, prescriptions; finalised records are read-only apart from addenda |
| **Laboratory** | Test catalogue, worklist by status, sample collection, results that cannot be changed once entered |
| **Pharmacy** | Medicine stock with low-stock and expiry alerts, restocking, a prescription queue, atomic dispensing |
| **Admissions** | Wards and beds, a live bed board, admit, transfer and discharge, nightly bed charges |
| **Billing & payments** | Invoices built from the visit's own charges, partial payments, discounts, voids, invoice and receipt PDFs |
| **Dashboard** | Role-specific figures, work queues ("Waiting for a bed", "Next to collect") and quick actions |
| **Reports** | Patients, appointments and revenue for any date range, with CSV export |
| **Staff** | Employee records (`EMP-0001`), optionally linked to a login |
| **Audit log** | Append-only record of who did what, viewable by the administrator |

## 👥 Who can do what

| | Admin | Doctor | Nurse | Receptionist | Lab | Pharmacist | Accountant |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Patients | manage | view | manage | manage | view | view | view |
| Appointments | manage | own | view | manage | | | |
| Medical records | view | write | vitals | | | | |
| Admissions | view | request, discharge | transfer, discharge | admit, discharge | | | |
| Laboratory | view, catalogue | order | | | process, catalogue | | |
| Pharmacy | dispense | view stock | | | | dispense | |
| Billing | view | | | invoice, pay | | | full |
| Reports | all | | | patients, appointments | | | revenue |
| Departments, wards, staff, audit log | manage | | | | | | |

A doctor sees only their own appointments, but reads every patient's history, because continuity of care needs the previous visit. The full matrix is in [`server/constants/permissions.js`](server/constants/permissions.js), the single place access is defined.

## 🛠 Tech stack and architecture

| Layer | Technology |
|---|---|
| Client | React 18, Vite 6, Material UI 6, MUI X DataGrid, React Router 7, React Hook Form |
| Server | Node.js, Express 4, express-validator, helmet, express-rate-limit, pdfkit |
| Database | MongoDB Atlas with Mongoose 9 |
| Auth | JWT in an httpOnly cookie, bcrypt password hashing |
| Hosting | Netlify (client) and Render (server) |

```mermaid
flowchart LR
    B[Browser] -->|HTTPS| N[Netlify<br/>React app]
    N -->|/api proxied, same origin| R[Render<br/>Express API]
    R --> M[(MongoDB Atlas)]
```

Inside the server, every request passes through the same layers:

```mermaid
flowchart LR
    RT[Routes<br/>auth · role check · validation · audit tag] --> C[Controllers<br/>request and response]
    C --> S[Services<br/>business rules]
    S --> MD[Models<br/>schemas and indexes]
```

## 🚀 Getting started

**Prerequisites:** Node.js 20 or newer, and a MongoDB database (a free MongoDB Atlas cluster, or MongoDB running locally).

### 1. Server

```bash
cd server
npm install
cp .env.example .env      # then fill in the values below
npm run seed              # loads demo data (wipes the target database first)
npm run dev               # http://localhost:5000
```

| Variable | Required | Purpose |
|---|:-:|---|
| `MONGO_URI` | ✅ | MongoDB connection string, ending in `/hms` |
| `JWT_SECRET` | ✅ | Random string, at least 32 characters |
| `CLIENT_ORIGIN` | in production | The client's URL, for CORS |
| `NODE_ENV` | | `development` or `production` |
| `PORT` | | API port, default `5000` |
| `JWT_EXPIRES_IN` | | Session length, default `1h` |
| `SEED_PASSWORD` | | Password for every demo account, default `Demo@1234` |
| `LOGIN_LIMIT_PER_ACCOUNT` / `LOGIN_LIMIT_PER_IP` | | Failed sign-ins allowed per 15 minutes, default 10 and 50 |
| `DNS_SERVERS` | | Only if connecting to Atlas fails with `querySrv ECONNREFUSED`, e.g. `8.8.8.8,1.1.1.1` |

In production the server refuses to start if `JWT_SECRET` or `CLIENT_ORIGIN` is missing, so a misconfigured deploy fails loudly instead of quietly.

### 2. Client

```bash
cd client
npm install
npm run dev               # http://localhost:5173
```

The client always calls `/api` on its own address. Vite forwards that to the server during development, and Netlify does the same in production.

### Scripts

| Where | Command | Does |
|---|---|---|
| server | `npm run dev` | Start the API with auto-restart |
| server | `npm start` | Start the API |
| server | `npm run seed` | Reset the database and load demo data |
| server | `npm run rbac` | Check every role against every endpoint |
| client | `npm run dev` | Start the app |
| client | `npm run build` | Build for production into `client/dist` |

## 🎬 Demo accounts and a guided tour

Every account's password is `SEED_PASSWORD` (`Demo@1234` unless you changed it). All data is fake.

| Username | Role | Name |
|---|---|---|
| `admin` | Administrator | Alice Admin |
| `doctor` | Doctor, Cardiology | Dr. David Perera |
| `doctor2` | Doctor, Paediatrics | Dr. Niluka Senanayake |
| `nurse` | Nurse | Nimal Nurse |
| `receptionist` | Receptionist | Rita Reception |
| `lab` | Lab technician | Lahiru Lab |
| `pharmacist` | Pharmacist | Priya Pharmacy |
| `accountant` | Accountant | Asela Accounts |

**Follow one patient through the hospital:**

1. **receptionist**: book an appointment, then **Check in** from the dashboard.
2. **doctor**: **Start consultation**, write a diagnosis and a prescription, order a lab test, and request admission if needed.
3. **lab**: **Collect** the sample, then enter the result. Results are final once saved.
4. **receptionist**: **Admit** the patient to a free bed from the "Waiting for a bed" queue.
5. **nurse**: transfer the patient between beds; after the doctor orders discharge, **Discharge**.
6. **pharmacist**: **Dispense** from the prescription queue and watch the stock fall.
7. **accountant**: **Create invoice**. Consultation, tests, medicines and bed nights appear on one bill. Take a payment and download the receipt PDF.
8. **admin**: open the **Audit Log** to see every step above, including any refused requests.

## 📡 API overview

All routes sit under `/api`, and every route except health and sign-in requires a session.

| Base path | Covers |
|---|---|
| `/auth` | Sign in (rate-limited), sign out, current user |
| `/patients`, `/doctors`, `/departments` | Core records; free slots at `/doctors/:id/slots`; history at `/patients/:id/records` |
| `/appointments` | Book, reschedule, change status, cancel |
| `/records` | Consultations, vitals, finalise, addenda |
| `/lab-tests`, `/lab-requests` | Catalogue, orders, collect, result, cancel |
| `/medicines`, `/pharmacy` | Stock, restock, alerts, prescription queue, dispense |
| `/wards`, `/beds`, `/admissions` | Bed board, request, admit, transfer, order discharge, discharge |
| `/invoices` | Create, sync charges, payments, discount, void, PDFs |
| `/dashboard`, `/reports` | Role-specific figures; reports with `?format=csv` |
| `/employees`, `/audit-logs` | Staff records; the read-only audit log |

## 🔒 Security

- Passwords are hashed with **bcrypt** and never returned by the API.
- Sessions are a **JWT in an httpOnly, SameSite cookie**, Secure in production, so page scripts cannot read them.
- **Sign-in is rate-limited**, and it gives the same answer for an unknown user and a wrong password, so it cannot be used to find usernames.
- **Every route checks the role on the server.** Hiding a button is a convenience only.
- **Every write is validated and whitelisted field by field**, so extra fields in a request (for example a forged `status` or `total`) are ignored.
- **CSV exports neutralise spreadsheet formulas**, so a patient named `=HYPERLINK(...)` cannot run code when the file is opened.
- **The audit log is append-only.** The database layer refuses every update and delete.
- **Only fake data is ever seeded**, and the seed refuses to run when `NODE_ENV=production`.

## 🧪 Testing

`npm run rbac` (in `server/`) signs in as every role and calls each of 62 endpoints, comparing the result with an expected matrix you can edit in one place:

```
496/496 cells passed across 62 endpoints and 8 callers
All cells PASS: no role reached anything it should not.
```

It never creates, changes or deletes data, so it is safe to run against a deployed server: `npm run rbac -- https://your-site/api`. It exits with a non-zero code if any cell fails.

## 📁 Project structure

```
├── client/                  React app (Vite + MUI)
│   └── src/
│       ├── api/             API calls, one module per resource
│       ├── auth/            Session context and route guards
│       ├── components/      Shared tables, dialogs, empty and error states
│       ├── config/          Permission mirror, route access, sidebar
│       └── pages/           One folder per module
├── server/                  Express API
│   ├── constants/           Roles, permissions, statuses, limits
│   ├── middleware/          Auth, role checks, validation, audit, rate limit
│   ├── models/              Mongoose schemas and indexes
│   ├── routes/ controllers/ services/ validators/
│   ├── scripts/rbac-check.js
│   └── seed.js
└── docs/                    Deployment guide, development plan, screenshots
```

## ☁️ Deployment

The client deploys to **Netlify** and the server to **Render**, with **MongoDB Atlas** as the database. Netlify forwards `/api` to Render, so the browser only ever talks to one address. Step-by-step settings, environment variables and troubleshooting are in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## 📌 Project status

| Phase | Scope | |
|---|---|:-:|
| 1 | Foundation, authentication, role-based access | ✅ |
| 2 | Departments, doctors, patients | ✅ |
| 3 | Appointments | ✅ |
| 4 | Medical records and prescriptions | ✅ |
| 5 | Laboratory and pharmacy | ✅ |
| 6 | Billing and dashboard | ✅ |
| 7 | Reports, staff, audit log, role testing | ✅ |
| + | Admissions, dashboard work queues | ✅ |
| 8 | Final deploy, documentation, demo | ⏳ |

---

<div align="center">
<sub>University project. All patient and staff data in this repository is fictional.</sub>
</div>
