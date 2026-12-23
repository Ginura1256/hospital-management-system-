# User guide

Sign in with your username and password. The side menu shows only the pages your role can use, and your dashboard shows the work waiting for you, with buttons to act on it directly.

You are signed out after 30 minutes without activity. If you open a page your role cannot use, you see **Not allowed**: choose **Back to Dashboard**.

> The demo accounts and their password are listed in the [README](../README.md#demo-accounts). They are for demonstration only.

---

## Receptionist

**Register a patient.** Dashboard → **Register patient**. Fill in the form → **Save**. The patient gets a number such as `PT-0026`.

**Book an appointment.** Dashboard → **Book appointment**. Choose the patient, department, doctor and date, pick a free time → **Book**.

**Check a patient in.** On the dashboard, **Today's schedule** → **Check in**. Or open **Appointments** → **Actions** → **Check in**.

**Reschedule or cancel.** **Appointments** → **Actions** → **Reschedule** or **Cancel appointment**.

**Give a patient a bed.** Dashboard → **Waiting for a bed** → **Admit**. Choose a ward and a free bed → **Admit**.

**Complete a discharge.** **Admissions** → **Discharge ordered** tab → **Actions** → **Complete discharge**.

**Bill a visit.** **Billing** → **Create invoice**. Pick the finished visit → **Create invoice**. The charges fill in automatically. A visit whose patient is still admitted cannot be billed until discharge.

**Take a payment.** Open the invoice → **Add payment**. The amount defaults to the balance; change it for a part payment → **Record payment**. Download the **Receipt PDF** from the payment row.

**Reports.** **Reports** → **Patients** or **Appointments** tab → choose dates → **Download CSV**.

## Doctor

**See your patients today.** The dashboard lists **My patients today**, checked-in patients first.

**Run a consultation.** Choose **Start consultation** on a checked-in patient. Record the complaint, vitals, diagnosis, notes and prescriptions → **Save draft**.

**Order lab tests.** In the consultation, **Laboratory** section → choose tests and priority → **Order tests**. Results appear there once the lab enters them.

**Request admission.** In the consultation, **Admission** section → ward type and urgency → **Request admission**. The front desk assigns the bed.

**Finish the visit.** **Finalise** (a diagnosis and either notes or a prescription are required). A final record cannot be edited; add an **addendum** from the record view if something changes later.

**Discharge an inpatient.** Dashboard → **My inpatients**, or **Admissions** → **Actions** → **Order discharge**. Only the responsible doctor can do this.

**Read a patient's history.** **Patients** → open the patient → **History** tab.

## Nurse

**Record vitals.** Dashboard → **Waiting for vitals** → open the patient → enter vitals → **Save draft**. Nurses can change vitals only.

**Move a patient to another bed.** **Admissions** → **Actions** → **Transfer bed** → choose the new bed.

**Complete a discharge.** Dashboard → **Discharges to complete** → **Discharge**. The bed becomes free.

**Register or update patients.** **Patients** → **Register Patient**, or open a patient → **Edit**.

## Lab technician

**Work the list.** **Lab Worklist** has a tab per status. On the dashboard, **Next to collect** lists urgent requests first.

**Collect a sample.** **Collect** on the request.

**Enter a result.** **Sample collected** tab → **Enter result** → value, unit, flag (normal, abnormal or critical), notes → **Save**. **A saved result cannot be changed.**

**Manage the test catalogue.** **Lab Tests** → add, edit or withdraw tests and prices.

## Pharmacist

**Dispense.** **Prescriptions** lists finished consultations with medicines still to hand over → **Dispense** on a line → choose the stock item and quantity → **Dispense**. Stock falls at once. Expired stock cannot be chosen.

**Watch stock.** **Medicines** shows **Low stock**, **Expiring** and **Expired** badges; the dashboard counts them.

**Restock.** **Medicines** → **Restock** → quantity, batch, expiry.

## Accountant

**Bill and collect.** Same as the receptionist (see above), plus:

**Discount.** Open an unpaid invoice → **Discount** → amount and reason. Not possible once a payment has been taken.

**Void.** Open an invoice with no payments → **Void** → reason. A void invoice cannot be changed.

**Add late charges.** **Sync charges** adds lab tests or medicines recorded after the invoice was raised.

**Revenue.** The dashboard shows today, this month, outstanding balances and a 7-day chart. **Reports** → **Revenue** → choose dates → **Download CSV**.

## Administrator

**Oversee.** The dashboard shows patients, appointments, revenue, bed occupancy, pending lab work and stock alerts.

**Reference data.** **Departments**, **Doctors** (including weekly hours and fees), **Lab Tests**, **Wards & Beds** (nightly rates, adding beds, marking a bed out of service).

**Staff.** **Staff** → add, edit or deactivate employees.

**Audit log.** **Audit Log** → filter by user, action, outcome or date. Entries cannot be edited or deleted.

**Reports.** All three reports.

The administrator can **view** billing but not change it, and can view medical records but not write them.
