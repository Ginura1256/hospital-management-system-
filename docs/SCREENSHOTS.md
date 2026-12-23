# Screenshots for the report

A capture list, screen by screen. Take them right after a fresh seed (`npm run seed -- --force`) so the data looks complete, at a browser width of about 1600 px. Every name on screen is fictional.

Suggested file names are in brackets. Save them in `docs/screenshots/`.

## Sign-in and access

- [ ] **Sign-in page** (`login.png`)
- [ ] **"Not allowed" page**: as `lab`, go to `/billing` (`not-allowed.png`)
- [ ] **Side menus of two roles side by side**, e.g. `admin` and `lab`, to show role-based navigation (`menu-admin.png`, `menu-lab.png`)

## Dashboards

- [ ] **Admin:** all cards and the 7-day revenue chart (`dashboard-admin.png`)
- [ ] **Receptionist:** today's schedule with **Check in**, **Waiting for a bed** with **Admit** (`dashboard-receptionist.png`)
- [ ] **Doctor:** my patients today, latest results, my inpatients (`dashboard-doctor.png`)
- [ ] **Accountant:** revenue cards and chart (`dashboard-accountant.png`)

## Patients and appointments

- [ ] **Patients list** with a search typed in (`patients.png`)
- [ ] **Register Patient form** with a validation message showing (`patient-form.png`)
- [ ] **Patient history** tab for **Lakshman Herath** (`patient-history.png`)
- [ ] **Appointments** for today with the **Actions** menu open (`appointments.png`)
- [ ] **Book appointment** dialog with free time slots (`book-appointment.png`)

## Consultation and records

- [ ] **Consultation** for **Kamal Fernando** as `doctor`: vitals, lab section, admission section (`consultation.png`)
- [ ] **Printable record view** of a finished consultation (`record-view.png`)

## Laboratory

- [ ] **Lab worklist**, *Requested* tab, urgent request first (`lab-worklist.png`)
- [ ] **Enter result** dialog (`lab-result.png`)

## Pharmacy

- [ ] **Prescription queue** (`prescription-queue.png`, already in the repository)
- [ ] **Medicines** with Low stock, Expiring and Expired badges (`medicines.png`)
- [ ] **Dispense** dialog with expired stock greyed out (`dispense.png`)

## Admissions

- [ ] **Bed board** (`bed-board.png`)
- [ ] **Admit** dialog choosing a bed (`admit.png`)
- [ ] **Wards & Beds** page as `admin` (`wards.png`)

## Billing

- [ ] **Invoice list** with Paid, Part paid and Unpaid chips (`invoices.png`)
- [ ] **Invoice detail** for **Hiruni Wickramasinghe** showing the ward-stay lines (`invoice-detail.png`)
- [ ] **Add payment** dialog (`payment.png`)
- [ ] **Invoice PDF** and **receipt PDF** opened in the browser (`invoice-pdf.png`, `receipt-pdf.png`)

## Reports, staff and audit

- [ ] **Reports**, *Revenue* tab with its summary (`report-revenue.png`)
- [ ] **A CSV export opened in Excel** (`report-csv.png`)
- [ ] **Staff** list (`staff.png`)
- [ ] **Audit log** filtered to *denied* (`audit-log.png`)

## Behind the scenes (optional, good for the testing chapter)

- [ ] **`npm run rbac` output** ending in `496/496 cells passed` (`rbac-check.png`)
- [ ] **Seed refusing to wipe Atlas** without `--force` (`seed-guard.png`)
- [ ] **A phone-width view** of any page, using the browser's device toolbar (`mobile.png`)
