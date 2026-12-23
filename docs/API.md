# API reference

Every route is under `/api` on the same address as the app. Apart from health, sign-in and sign-out, every route needs a session (the `hms_token` cookie set by sign-in) and returns **401** without one. A signed-in role that is not listed gets **403**.

**Roles allowed** is generated from the route files themselves, so it is exactly what the server enforces. Some routes add a rule on top, noted in *What it does* (for example, a doctor sees only their own appointments).

Responses are JSON: `{ "success": true, "data": ... }`, or `{ "success": true, "items": [...], "pagination": {...} }` for lists (`?page=`, `?limit=` up to 100). Errors are `{ "success": false, "message": "...", "details": [...] }`. All money is in **whole cents** (Rs 1,500.00 is `150000`).

## Health and sign-in

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/health` | public | Server and database status (used to wake the server) |
| POST | `/auth/login` | public | Sign in; sets the session cookie. Rate-limited |
| POST | `/auth/logout` | public | Sign out; clears the cookie |
| GET | `/auth/me` | any signed-in user | The signed-in user |

## Departments

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/departments` | all roles | List departments |
| GET | `/departments/:id` | all roles | One department |
| POST | `/departments` | admin | Create |
| PATCH | `/departments/:id` | admin | Update |
| DELETE | `/departments/:id` | admin | Deactivate (soft delete) |

## Doctors

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/doctors` | all roles | List doctors (filter by department) |
| GET | `/doctors/:id` | all roles | One doctor |
| POST | `/doctors` | admin | Create a doctor profile |
| PATCH | `/doctors/:id` | admin | Update details, fee, weekly availability |
| DELETE | `/doctors/:id` | admin | Deactivate |
| GET | `/doctors/:id/slots` | admin, receptionist, nurse, doctor | Free appointment slots on a date |

## Patients

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/patients` | all roles | Search and list patients |
| GET | `/patients/:id` | all roles | One patient |
| POST | `/patients` | admin, receptionist, nurse | Register (PT- number assigned) |
| PATCH | `/patients/:id` | admin, receptionist, nurse | Update |
| DELETE | `/patients/:id` | admin, receptionist, nurse | Deactivate |
| GET | `/patients/:id/records` | admin, doctor, nurse | Medical history (clinical roles only) |

## Appointments

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/appointments` | admin, receptionist, nurse, doctor | List by date, doctor, status (a doctor sees only their own) |
| GET | `/appointments/:id` | admin, receptionist, nurse, doctor | One appointment |
| POST | `/appointments` | admin, receptionist | Book a slot (double booking refused) |
| PATCH | `/appointments/:id/reschedule` | admin, receptionist | Move to another slot |
| PATCH | `/appointments/:id/status` | admin, receptionist, doctor | Check in, complete, no-show (a doctor: own only) |
| PATCH | `/appointments/:id/cancel` | admin, receptionist | Cancel with a reason; frees the slot |

## Medical records

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| POST | `/records` | doctor | Start a consultation for a checked-in appointment |
| GET | `/records/:id` | admin, doctor, nurse | One record |
| GET | `/records/by-appointment/:appointmentId` | admin, doctor, nurse | The record for an appointment |
| PATCH | `/records/:id` | doctor, nurse | Update a draft (a nurse: vitals only) |
| PATCH | `/records/:id/finalize` | doctor | Finalise; completes the appointment |
| GET | `/records/:id/lab-requests` | admin, doctor, nurse | Lab tests ordered in this consultation |
| POST | `/records/:id/addenda` | doctor | Add an addendum to a final record |

## Laboratory

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/lab-tests` | admin, lab, doctor | Test catalogue |
| GET | `/lab-tests/:id` | admin, lab, doctor | One test |
| POST | `/lab-tests` | admin, lab | Add a test |
| PATCH | `/lab-tests/:id` | admin, lab | Update |
| DELETE | `/lab-tests/:id` | admin, lab | Withdraw |
| GET | `/lab-requests` | admin, lab, doctor | Worklist by status (a doctor sees only their own orders) |
| GET | `/lab-requests/:id` | admin, lab, doctor | One request |
| POST | `/lab-requests` | doctor | Order tests on a draft consultation |
| PATCH | `/lab-requests/:id/collect` | lab | Mark sample collected |
| PATCH | `/lab-requests/:id/result` | lab | Enter the result (final) |
| PATCH | `/lab-requests/:id/cancel` | doctor | Cancel before collection |

## Pharmacy

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/medicines` | admin, pharmacist, doctor | Stock list with alert flags |
| GET | `/medicines/:id` | admin, pharmacist, doctor | One medicine |
| POST | `/medicines` | admin, pharmacist | Add a medicine |
| PATCH | `/medicines/:id` | admin, pharmacist | Update details (not quantity) |
| DELETE | `/medicines/:id` | admin, pharmacist | Deactivate |
| PATCH | `/medicines/:id/restock` | admin, pharmacist | Add stock |
| GET | `/pharmacy/prescriptions` | admin, pharmacist | Prescriptions waiting to be dispensed |
| GET | `/pharmacy/prescriptions/:id` | admin, pharmacist | One waiting prescription |
| POST | `/pharmacy/dispense` | admin, pharmacist | Dispense a line; deducts stock atomically |
| GET | `/pharmacy/dispensings` | admin, pharmacist | Dispensing history |
| GET | `/pharmacy/alerts` | admin, pharmacist | Low stock, expiring, expired |

## Admissions

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/wards` | admin, doctor, nurse, receptionist | List wards |
| GET | `/wards/:id` | admin, doctor, nurse, receptionist | One ward |
| POST | `/wards` | admin | Add a ward |
| PATCH | `/wards/:id` | admin | Update name, type, nightly rate |
| DELETE | `/wards/:id` | admin | Close a ward (refused if occupied) |
| GET | `/beds` | admin, doctor, nurse, receptionist | List beds (filter by ward) |
| GET | `/beds/:id` | admin, doctor, nurse, receptionist | One bed |
| POST | `/beds` | admin | Add a bed |
| PATCH | `/beds/:id` | admin | Relabel, out of service (refused if occupied) |
| DELETE | `/beds/:id` | admin | Remove (refused if occupied) |
| GET | `/admissions/bed-board` | admin, doctor, nurse, receptionist | Every ward and bed with its occupant |
| GET | `/admissions` | admin, doctor, nurse, receptionist | List by status (?mine=true for a doctor) |
| GET | `/admissions/:id` | admin, doctor, nurse, receptionist | One admission |
| POST | `/admissions` | doctor | Request admission from a draft consultation |
| PATCH | `/admissions/:id/admit` | receptionist | Assign a bed |
| PATCH | `/admissions/:id/transfer` | nurse | Move to another bed |
| PATCH | `/admissions/:id/order-discharge` | doctor | Order discharge (responsible doctor) |
| PATCH | `/admissions/:id/discharge` | nurse, receptionist | Complete discharge; frees the bed |
| PATCH | `/admissions/:id/cancel` | doctor, receptionist | Withdraw a request before a bed is given |

## Billing

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/invoices/billable` | accountant, receptionist | Finished visits not yet invoiced |
| GET | `/invoices` | admin, accountant, receptionist | List (status, patient, date range, number) |
| GET | `/invoices/:id` | admin, accountant, receptionist | One invoice |
| POST | `/invoices` | accountant, receptionist | Create from a finished visit |
| POST | `/invoices/:id/sync` | accountant, receptionist | Add charges that appeared later |
| POST | `/invoices/:id/payments` | accountant, receptionist | Record a payment (overpayment refused) |
| PATCH | `/invoices/:id/discount` | accountant | Apply a discount with a reason |
| PATCH | `/invoices/:id/void` | accountant | Void with a reason |
| GET | `/invoices/:id/pdf` | admin, accountant, receptionist | Invoice PDF |
| GET | `/invoices/:id/payments/:paymentId/pdf` | admin, accountant, receptionist | Receipt PDF |

## Dashboard and reports

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/dashboard` | all roles | Cards for the caller's role |
| GET | `/dashboard/revenue-7-days` | admin, accountant | Payments per day, last 7 days |
| GET | `/reports/patients` | admin, receptionist | Patients registered in a range (?format=csv) |
| GET | `/reports/appointments` | admin, receptionist | Appointments in a range (?format=csv) |
| GET | `/reports/revenue` | admin, accountant | Payments received in a range (?format=csv) |

## Staff and audit log

| Method | Path | Roles allowed | What it does |
|---|---|---|---|
| GET | `/employees` | admin | Staff list |
| GET | `/employees/:id` | admin | One employee |
| POST | `/employees` | admin | Add (EMP- number assigned) |
| PATCH | `/employees/:id` | admin | Update |
| DELETE | `/employees/:id` | admin | Deactivate |
| GET | `/audit-logs` | admin | Audit log with filters (read only) |

---

Total: 96 routes. To check them all against every role, run `npm run rbac` in `server/`.
