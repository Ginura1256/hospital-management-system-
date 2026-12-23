# Specification compliance

How this project meets each requirement in the *Software Specification Document: Hospital Management System (HMS)*, sections 3 to 12. The specification itself is course material and is not stored in this repository.

| Status | Meaning |
|---|---|
| ✅ **Implemented** | Works as the requirement describes |
| 🟡 **Simplified** | Present, but narrower than the requirement or done a different way; the note says how |
| ❌ **Not implemented** | Not built; listed in [FUTURE_WORK.md](FUTURE_WORK.md) |
| ➖ **Not applicable** | Describes the environment rather than the software |

**Summary:** of 124 items, 87 implemented, 20 simplified, 14 not implemented and 3 not applicable. Seven of the 14 not implemented are the specification's own "future enhancements" (section 12).

> **Database choice.** Section 9 lists MySQL, PostgreSQL, SQL Server or Oracle. This project uses **MongoDB** (on MongoDB Atlas) instead, to fit the MERN stack (MongoDB, Express, React, Node.js) chosen for the build. The data model covers every module in section 6. Guarantees a relational database would give through constraints are enforced here with unique indexes and atomic single-document updates: no double booking, one invoice per visit, one patient per bed, no overpayment.

---

## 3. Functional requirements

### 3.1 User management

| Requirement | Status | Note |
|---|---|---|
| Login | ✅ Implemented | Username and password; session in an httpOnly cookie |
| Logout | ✅ Implemented | Button in the top bar; also automatic after 30 minutes idle |
| Password management | ❌ Not implemented | No change-password or reset screen. Passwords are set by the seed (`SEED_PASSWORD`) |
| User roles | 🟡 Simplified | Seven fixed roles: admin, doctor, nurse, receptionist, lab, pharmacist, accountant. Accounts are created by the seed; there is no screen to add, edit or deactivate logins |
| Access control | ✅ Implemented | Every API route checks the role on the server; `npm run rbac` verifies all endpoints for every role |

### 3.2 Patient management

| Requirement | Status | Note |
|---|---|---|
| Register patient | ✅ Implemented | Generated IDs (`PT-0001`), validation on every field |
| Update patient information | ✅ Implemented | Edit form; soft delete |
| Search patient | ✅ Implemented | By name, patient ID or phone |
| View medical history | ✅ Implemented | Timeline of past consultations, for clinical roles only |
| Upload documents | ❌ Not implemented | No file uploads |

### 3.3 Doctor management

| Requirement | Status | Note |
|---|---|---|
| Add doctor | ✅ Implemented | Doctor profile linked to a login |
| Update doctor details | ✅ Implemented | Specialization, fee, department, availability |
| Department assignment | ✅ Implemented | Each doctor belongs to a department |
| Schedule management | 🟡 Simplified | Weekly working hours and slot length; no leave days or one-off schedule changes |

### 3.4 Appointment management

| Requirement | Status | Note |
|---|---|---|
| Book appointment | ✅ Implemented | From free slots; double booking blocked by the database |
| Cancel appointment | ✅ Implemented | With a reason; frees the slot |
| Reschedule appointment | ✅ Implemented | Moves to another free slot |
| Appointment status tracking | ✅ Implemented | Scheduled, checked in, completed, cancelled, no-show |

### 3.5 Electronic medical records

| Requirement | Status | Note |
|---|---|---|
| Patient diagnosis | ✅ Implemented | Recorded in the consultation; final records are read-only apart from addenda |
| Prescriptions | ✅ Implemented | Prescription lines with dose, frequency, duration |
| Treatment history | ✅ Implemented | Patient history timeline |
| Medical reports | 🟡 Simplified | Printable consultation record including lab results; no generated PDF report |

### 3.6 Laboratory management

| Requirement | Status | Note |
|---|---|---|
| Test requests | ✅ Implemented | Ordered by the doctor during the consultation, with priority |
| Sample collection | ✅ Implemented | Lab worklist, "Collect" action |
| Result entry | ✅ Implemented | Value, unit, flag (normal, abnormal, critical); final once saved |
| Report generation | 🟡 Simplified | Results appear on the printable consultation record; no separate lab report document |

### 3.7 Pharmacy management

| Requirement | Status | Note |
|---|---|---|
| Medicine inventory | ✅ Implemented | Stock list with price, batch, expiry, reorder level |
| Prescription processing | ✅ Implemented | Prescription queue; dispensing deducts stock atomically |
| Stock management | ✅ Implemented | Restock; quantity changes only through restock or dispensing |
| Expiry monitoring | ✅ Implemented | Expiring (within 30 days) and expired alerts; expired stock cannot be dispensed |

### 3.8 Billing system

| Requirement | Status | Note |
|---|---|---|
| Consultation charges | ✅ Implemented | Doctor's fee, added automatically |
| Laboratory charges | ✅ Implemented | Price frozen when the test was ordered |
| Pharmacy charges | ✅ Implemented | From what was actually dispensed |
| Admission charges | ✅ Implemented | Bed nights per ward at the rate frozen when the stay began; billed at discharge |
| Invoice generation | ✅ Implemented | One invoice per visit, built only from server-side data; discounts and voids with reasons |
| Payment recording | ✅ Implemented | Cash, card, bank transfer; partial payments; overpayment refused |

### 3.9 Staff management

| Requirement | Status | Note |
|---|---|---|
| Employee registration | ✅ Implemented | Employee records (`EMP-0001`), optionally linked to a login |
| Attendance | ❌ Not implemented | |
| Department assignment | ✅ Implemented | Optional department per employee |
| Leave records | ❌ Not implemented | |

### 3.10 Reports

| Requirement | Status | Note |
|---|---|---|
| Patient reports | ✅ Implemented | Registrations by day, gender, age group; CSV export |
| Appointment reports | ✅ Implemented | By status and by doctor; CSV export |
| Revenue reports | ✅ Implemented | Payments received by day and method; CSV export |
| Pharmacy reports | 🟡 Simplified | Stock alerts and dispensing history in the pharmacy screens; no report page or export |
| Laboratory reports | 🟡 Simplified | Worklist by status; no report page or export |
| Staff reports | 🟡 Simplified | Searchable staff list; no report page or export |

## 4. Non-functional requirements

| Requirement | Status | Note |
|---|---|---|
| **Performance:** supports multiple concurrent users | ✅ Implemented | Atomic operations tested with simultaneous requests: 10 bookings of one slot create one, 12 simultaneous payments are accepted once, 15 simultaneous dispenses move stock once |
| Fast response time | 🟡 Simplified | Paginated lists and indexed queries; no formal load testing |
| Optimized database performance | ✅ Implemented | Indexes for every frequent query; aggregation pipelines for reports and dashboard |
| **Security:** secure login | ✅ Implemented | Rate-limited, same answer for unknown user and wrong password |
| Password encryption | ✅ Implemented | bcrypt hashing; never returned by the API |
| Role-based access control | ✅ Implemented | Server-side on every route; see [SECURITY.md](SECURITY.md) |
| Audit logs | ✅ Implemented | Append-only log of sign-ins, changes, record views, exports and refusals |
| Automatic session timeout | ✅ Implemented | Signed out after 30 minutes idle; sessions also expire after 1 hour |
| **Reliability:** daily database backup | ❌ Not implemented | The free Atlas tier has no automated backups; a manual and scheduled plan is in [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md) |
| High availability | 🟡 Simplified | Atlas runs the database as a three-node replica set; the free Render server sleeps when idle and has a single instance |
| Data recovery support | 🟡 Simplified | Documented restore procedure; nothing automated |
| **Usability:** user-friendly interface | ✅ Implemented | Material UI, role-specific dashboard with work queues and quick actions |
| Responsive design | ✅ Implemented | Collapsible side menu on small screens |
| Easy navigation | ✅ Implemented | Sidebar shows only the pages a role can open |

## 5. System architecture

| Requirement | Status | Note |
|---|---|---|
| Presentation layer | ✅ Implemented | React app |
| Application layer | ✅ Implemented | Express routes and controllers |
| Business logic layer | ✅ Implemented | Services hold every business rule |
| Database layer | ✅ Implemented | Mongoose models and MongoDB |

## 6. Database modules

| Module | Status | Note |
|---|---|---|
| Users | ✅ Implemented | |
| Roles | 🟡 Simplified | A fixed list in code, not a table: every route is written for exactly these seven roles |
| Patients | ✅ Implemented | |
| Doctors | ✅ Implemented | |
| Departments | ✅ Implemented | |
| Appointments | ✅ Implemented | |
| Admissions | ✅ Implemented | With wards, beds and stays |
| Medical records | ✅ Implemented | |
| Laboratory tests | ✅ Implemented | Test catalogue and lab requests |
| Pharmacy | ✅ Implemented | Medicines and dispensings |
| Billing | ✅ Implemented | Invoices |
| Payments | 🟡 Simplified | Stored inside each invoice, so a payment and the balance change in one atomic step |
| Employees | ✅ Implemented | |

## 7. User interface specifications

| Requirement | Status | Note |
|---|---|---|
| **Login page:** username | ✅ Implemented | |
| Password | ✅ Implemented | |
| Login button | ✅ Implemented | |
| **Dashboard:** total patients | ✅ Implemented | Admin dashboard |
| Today's appointments | ✅ Implemented | |
| Revenue summary | ✅ Implemented | Today, this month, outstanding, 7-day chart (admin and accountant) |
| Laboratory requests | ✅ Implemented | Pending and urgent counts |
| Pharmacy alerts | ✅ Implemented | Low stock, expiring, expired |
| **Patient screen:** add patient | ✅ Implemented | |
| Edit patient | ✅ Implemented | |
| Search patient | ✅ Implemented | |
| View history | ✅ Implemented | |
| **Appointment screen:** schedule appointment | ✅ Implemented | |
| Calendar view | 🟡 Simplified | One day at a time with a date picker and free-slot chips; no month or week calendar |
| Doctor selection | ✅ Implemented | By department, then doctor |
| **Billing screen:** generate bill | ✅ Implemented | |
| Receive payment | ✅ Implemented | |
| Print receipt | ✅ Implemented | Receipt PDF per payment, and an invoice PDF |

## 8. Hardware requirements

| Requirement | Status | Note |
|---|---|---|
| Server hardware (Core i5/i7, 8-16 GB RAM, SSD) | ➖ Not applicable | Hosted on Render and MongoDB Atlas; no on-site server |
| Printer | 🟡 Simplified | Receipts, invoices and records are printed from the browser or as PDFs; no direct printer integration |
| LAN connection | ➖ Not applicable | Reached over the internet through a browser |
| Backup server | ➖ Not applicable | Backups would go to a storage location, not a dedicated server; see the backup plan |

## 9. Software requirements

| Requirement | Status | Note |
|---|---|---|
| Server OS: Windows Server or Linux | ✅ Implemented | Runs on Render's Linux servers |
| Web server: Apache, Nginx or IIS | 🟡 Simplified | Node.js/Express serves the API and Netlify serves the client; no Apache, Nginx or IIS |
| Language: PHP, Java, .NET or Node.js | ✅ Implemented | Node.js |
| Database: MySQL, PostgreSQL, SQL Server or Oracle | 🟡 Simplified | **MongoDB instead**, to fit the MERN stack (see the note at the top) |
| Client: Windows 10/11 with Chrome, Edge or Firefox | 🟡 Simplified | A standard web app for current browsers; developed in Chrome, not formally tested in Edge and Firefox |

## 10. Backup and recovery

| Requirement | Status | Note |
|---|---|---|
| Automatic daily backup | ❌ Not implemented | Not available on the free Atlas tier; a scheduled `mongodump` plan is documented |
| Weekly full backup | ❌ Not implemented | Documented in the plan |
| Disaster recovery plan | 🟡 Simplified | Written procedure in [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md); never rehearsed against a real outage |
| Audit trail | ✅ Implemented | Append-only audit log that the database refuses to change |

## 11. Benefits

These are outcomes rather than requirements; this shows what in the system supports each.

| Benefit | Status | Supported by |
|---|---|---|
| Faster patient registration | ✅ Implemented | One form, generated patient ID, quick action on the front desk dashboard |
| Improved appointment management | ✅ Implemented | Free-slot booking, check-in from the dashboard |
| Accurate billing | ✅ Implemented | Charges built from recorded services; whole-cent arithmetic on the server |
| Better inventory control | ✅ Implemented | Atomic stock changes, low-stock and expiry alerts |
| Reduced paperwork | ✅ Implemented | Electronic records, PDFs, CSV exports |
| Secure medical records | ✅ Implemented | Clinical data limited to clinical roles; every record view is audited |
| Enhanced patient care | 🟡 Simplified | Continuity of history and results for doctors; not measured |
| Better decision making through reports | 🟡 Simplified | Three reports and role dashboards; no trend analysis |

## 12. Future enhancements

| Enhancement | Status | Note |
|---|---|---|
| Mobile application | ❌ Not implemented | The web app is responsive |
| Patient portal | ❌ Not implemented | |
| SMS and email notifications | ❌ Not implemented | |
| Telemedicine | ❌ Not implemented | |
| Insurance integration | ❌ Not implemented | |
| AI-based decision support | ❌ Not implemented | |
| Biometric authentication | ❌ Not implemented | |
| Cloud deployment | ✅ Implemented | Netlify, Render and MongoDB Atlas |

See [FUTURE_WORK.md](FUTURE_WORK.md) for how these and the cut items would be added.
