# Future work

What is not in this version, roughly in the order it would be worth doing.

## Gaps against the specification

These were cut to fit the eight-day build. Each one is marked in [COMPLIANCE.md](COMPLIANCE.md).

| Item | What it would take |
|---|---|
| **Password management** | Change-password screen for every user; admin password reset; a forced change at first sign-in |
| **User account management** | An admin screen to add, edit and deactivate logins (today they come only from the seed) |
| **Attendance and leave records** | Daily attendance per employee; leave requests and approval |
| **Document uploads** | Attach scans and referral letters to a patient, stored in object storage with access checks |
| **PDF lab reports** | A printable lab report per request, like the invoice PDF |
| **Pharmacy, laboratory and staff reports** | Report pages with date ranges and CSV export, like the existing three |
| **Appointment calendar view** | Week and month views alongside the current day list |
| **Automated backups** | Scheduled `mongodump` or a paid Atlas tier; see [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md) |
| **Automated tests** | Unit and API tests run on every change. Today there is the `rbac-check` script plus checks run by hand during development |

**Admissions** was on the original cut list. It was built after Phase 7 and is complete, including bed-night billing.

## Hardening found in the final review

| Item | Why |
|---|---|
| **"Server is waking up" message** | The free Render server sleeps; the first sign-in can take about 50 seconds with no explanation. For now, open the health URL before using the app |
| **Refresh tokens** | Sessions could then be revoked before they expire and kept alive without re-signing in |
| **Narrower patient data for lab, pharmacy and accounts** | They need a name and an ID, not an address and date of birth |
| **Pin the Node.js version** | Add `"engines": { "node": ">=20" }` so Render cannot pick an older version |
| **Lab request date filter** | Uses UTC days instead of Colombo days (no screen uses it yet) |
| **"Reviewed" flag on lab results** | So "Lab results to review" counts only unread results |
| **Update `nodemon`** | Clears two moderate advisories in this development-only tool |

## Enhancements from the specification (section 12)

| Enhancement | Notes |
|---|---|
| Mobile application | The web app already works on phones; a native app would add offline use and notifications |
| Patient portal | Patients view appointments, results and bills; needs patient accounts and much stricter data separation |
| SMS and email notifications | Appointment reminders, results ready, bills due |
| Telemedicine | Video consultations linked to the existing records |
| Insurance integration | Claims against invoices; split between patient and insurer |
| AI-based decision support | For example, flagging abnormal results or drug interactions; needs clinical validation |
| Biometric authentication | Fingerprint or face sign-in for staff |
| Cloud deployment | **Done:** Netlify, Render and MongoDB Atlas |
