# Hospital Management System (HMS)

University project. MERN stack: MongoDB + Mongoose, Express, React (Vite) + MUI, Node.

**Current status: Phase 5 complete** — foundation and auth, departments and doctors,
patients, appointments, medical records and prescriptions, laboratory and pharmacy.

| Phase | Scope | State |
|---|---|---|
| 1 | Foundation, authentication, RBAC, deploy config | Done |
| 2 | Departments, doctors, patients | Done |
| 3 | Appointments | Done |
| 4 | Medical records and prescriptions | Done |
| 5 | Laboratory and pharmacy | Done |
| 6 | Billing and dashboard | Not started |
| 7 | Reports, staff, audit log, role testing | Not started |
| 8 | Final deploy, documentation, demo | Not started |

## Structure

```
/server    Express API (routes -> controllers -> services -> models)
/client    React SPA (Vite + MUI)
/docs      Development plan and deployment guide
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
npm run seed             # demo users and fake clinical data
npm run dev              # http://localhost:5000
```

Server environment variables:

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development` or `production` |
| `PORT` | API port (default 5000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string — change before deploying |
| `JWT_EXPIRES_IN` | Token lifetime (default `1h`) |
| `CLIENT_ORIGIN` | Allowed CORS origin(s), comma-separated |
| `SEED_PASSWORD` | Password given to every seeded demo user |

[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) covers Atlas, Render and Netlify in full.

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
| `doctor` | Doctor (Dr. David Perera, Cardiology) |
| `doctor2` | Doctor (Dr. Niluka Senanayake, Paediatrics) |
| `nurse` | Nurse |
| `receptionist` | Receptionist |
| `lab` | Lab Technician |
| `pharmacist` | Pharmacist |
| `accountant` | Accountant |

The seed also creates 4 departments, 10 patients (`PT-0001`–`PT-0010`), 10 appointments
across today and tomorrow, 3 medical records (2 final, 1 draft), 8 lab tests, 3 lab
requests in different statuses, and 12 medicines — including one low on stock, one
expiring within 30 days and one already expired, so the pharmacy alerts have something
to show.

Fake data only. The seed refuses to run when `NODE_ENV=production`.

## API

Every route below sits behind `auth` and `authorize(...roles)`. The role lists come from
a single frozen matrix in [server/constants/permissions.js](server/constants/permissions.js);
nothing else decides access.

### Auth

| Method | Route | Access |
|---|---|---|
| GET | `/api/health` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/logout` | Public |
| GET | `/api/auth/me` | Authenticated |

Login sets a JWT in an httpOnly cookie.

### Core records

`/api/departments`, `/api/doctors` and `/api/patients` each expose the generic CRUD set
built by [server/routes/crudRouter.js](server/routes/crudRouter.js):
`GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id` (soft delete, `active: false`).

| Resource | Read | Write |
|---|---|---|
| Departments | all staff | admin |
| Doctors | all staff | admin |
| Patients | all staff | admin, receptionist, nurse |

Patient IDs are generated atomically from a counter collection, so `PT-0001` can never
be issued twice. List endpoints paginate server-side and escape user input before
building any search regex.

Two extra routes hang off these:

| Method | Route | Access |
|---|---|---|
| GET | `/api/doctors/:id/slots` | admin, receptionist, nurse, doctor |
| GET | `/api/patients/:id/records` | admin, doctor, nurse |

`/patients/:id/records` is mounted on the patients router for a natural URL but guarded
by the **medical records** matrix, which is narrower than the patients one.

### Appointments

| Method | Route | Access |
|---|---|---|
| GET | `/api/appointments` | admin, receptionist, nurse, doctor |
| GET | `/api/appointments/:id` | admin, receptionist, nurse, doctor |
| POST | `/api/appointments` | admin, receptionist |
| PATCH | `/api/appointments/:id/reschedule` | admin, receptionist |
| PATCH | `/api/appointments/:id/status` | admin, receptionist, doctor |
| PATCH | `/api/appointments/:id/cancel` | admin, receptionist |

A doctor sees only their own appointments: the service overwrites the query filter with
their profile id, so an explicit `?doctor=` cannot widen it, and another doctor's
appointment returns 404 rather than 403.

Double booking is prevented in the database, not in application code — a unique index on
`{doctor, date, startTime}` with `partialFilterExpression: { isActive: true }`. Cancelling
or marking no-show clears `isActive`, which frees the slot. The duplicate-key error is
caught and returned as `409 Slot already booked`.

Dates are `"YYYY-MM-DD"` strings and times `"HH:mm"`, with "now" resolved in
`Asia/Colombo` — Render runs in UTC, and a UTC midnight reads as the previous day in
Colombo for five and a half hours.

### Medical records

| Method | Route | Access |
|---|---|---|
| POST | `/api/records` | doctor |
| GET | `/api/records/:id` | admin, doctor, nurse |
| GET | `/api/records/by-appointment/:appointmentId` | admin, doctor, nurse |
| PATCH | `/api/records/:id` | doctor, nurse |
| PATCH | `/api/records/:id/finalize` | doctor |
| POST | `/api/records/:id/addenda` | doctor |
| GET | `/api/records/:id/lab-requests` | admin, doctor, nurse |

A record can only be created for a `checked_in` appointment belonging to the logged-in
doctor, and a unique index on `appointment` guarantees one record per visit. Finalizing
requires a diagnosis plus either notes or at least one prescription; it sets
`status: final` and moves the appointment to `completed`.

`PATCH /:id` is shared by doctors and nurses, but a nurse may write `vitals` and nothing
else — the whitelist is a separate, shorter field list, so a nurse posting a diagnosis
gets 200 with only the vitals saved. Vitals merge rather than replace.

A final record is read-only. The only permitted changes are an addendum by the owning
doctor, and the `dispensed`/`medicine` fields of a prescription line written by the
pharmacy dispense path.

Receptionist, lab, pharmacist and accountant have no access to any of these routes.

### Laboratory

| Method | Route | Access |
|---|---|---|
| — | `/api/lab-tests` (CRUD set) | read: admin, lab, doctor · write: admin, lab |
| GET | `/api/lab-requests` | admin, lab, doctor |
| GET | `/api/lab-requests/:id` | admin, lab, doctor |
| POST | `/api/lab-requests` | doctor |
| PATCH | `/api/lab-requests/:id/collect` | lab |
| PATCH | `/api/lab-requests/:id/result` | lab |
| PATCH | `/api/lab-requests/:id/cancel` | doctor |

Status flow: `requested → sample_collected → resulted`, with `cancelled` reachable from
the first two only. The transition table has no edge out of `resulted`, which is what
makes results immutable.

**Lab staff never receive clinical content.** The lab path uses a different populate set
that does not fetch the medical record at all, and the response is built by naming
fields — patient name, patient ID, gender, **age derived from the date of birth**, the
test, the priority and the request's own clinical note. Diagnosis, notes, treatment plan
and vitals are not filtered out on the way; they are never loaded.

`priceAtRequest` is copied from the catalogue when the request is created, so later price
changes do not rewrite history.

### Pharmacy

| Method | Route | Access |
|---|---|---|
| — | `/api/medicines` (CRUD set) | read: admin, pharmacist, doctor · write: admin, pharmacist |
| PATCH | `/api/medicines/:id/restock` | admin, pharmacist |
| GET | `/api/pharmacy/prescriptions` | admin, pharmacist |
| GET | `/api/pharmacy/prescriptions/:id` | admin, pharmacist |
| POST | `/api/pharmacy/dispense` | admin, pharmacist |
| GET | `/api/pharmacy/dispensings` | admin, pharmacist |
| GET | `/api/pharmacy/alerts` | admin, pharmacist |

Stock moves only through restock and dispense: `quantity` is accepted when a medicine is
created but excluded from the update whitelist, so it cannot be edited by hand. Expired,
inactive and low-stock states are derived on read rather than stored.

Dispensing is four steps:

1. **Claim** the prescription line with a `findOneAndUpdate` that also requires
   `dispensed: false`, so only one caller can win.
2. **Deduct** stock with `$inc`, under a filter demanding the medicine be active,
   unexpired and sufficiently stocked.
3. **Revert** the claim if the deduction matched nothing, and say which condition failed.
4. **Record** a `Dispensing` row, with the total computed server-side.

MongoDB transactions are not used — they require a replica set, and the development
database is standalone. The revert covers a failed deduction. It does not cover the
process dying between steps 1 and 4, which would leave a claimed line with no stock
movement and no `Dispensing` row; that window is documented at the call site and is
findable afterwards.

The pharmacy queue is minimised the same way the lab worklist is: patient, prescribing
doctor, visit date and the prescription lines, never the diagnosis or notes.

Medicine expiry dates are stored as `"YYYY-MM-DD"` strings like every other date in the
system, so a medicine does not become undispensable the evening before it expires.

## Security notes

- Passwords hashed with bcrypt; `passwordHash` is never returned by the API.
- JWT stored in an httpOnly cookie, so page scripts cannot read it.
- Login returns the same message for an unknown user and a wrong password, so the
  endpoint cannot be used to discover valid usernames.
- `active: false` is checked on every request, so deactivating a user ends their
  existing session immediately rather than at token expiry.
- Every route is authorised server-side. Hiding sidebar items is cosmetic only — the
  client mirrors the permission matrix in
  [client/src/config/permissions.js](client/src/config/permissions.js), and that copy
  decides menus and nothing else.
- Writes are validated and field-whitelisted. Nested objects are rebuilt field by field;
  whitelisting the top level alone would let `vitals` or a prescription line carry
  anything.
- Totals and stock changes are computed on the server only.

## Deployment

**Server (Render):** root directory `server`, build `npm install`, start `npm start`.
Set all server environment variables, with `NODE_ENV=production` and `CLIENT_ORIGIN`
pointing at the Netlify URL.

**Client (Netlify):** base directory `client`, build `npm run build`, publish `client/dist`.
In [client/netlify.toml](client/netlify.toml), replace `REPLACE-WITH-RENDER-APP` with the
real Render hostname.

Never commit `.env`.
