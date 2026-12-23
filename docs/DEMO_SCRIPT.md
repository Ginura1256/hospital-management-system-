# Five-minute demo

One patient's journey through the hospital, told by the staff who handle it. Every name and amount below comes from the demo data, so it is the same after every reseed. All of it is fictional.

## Before you start (not timed)

- [ ] **Wake the server.** At least two minutes before, open `https://YOUR-API.onrender.com/api/health` and wait for `"db":"connected"`. The free server sleeps and takes about 50 seconds to wake.
- [ ] **If you rehearsed, reset the data:** `cd server` → `npm run seed -- --force` (about a minute). The names and amounts below assume fresh data.
- [ ] Open the site and sign out. Keep this page open on a second screen.
- [ ] Every password is the demo password (`Demo@1234` unless you changed it).

## The demo

| Time | Sign in as | Do | Say |
|---|---|---|---|
| 0:00 | `admin` | Sign in. Point at the dashboard cards: patients, today's appointments, revenue today, **beds occupied (2 of 16)**, stock alerts. Point at the 7-day revenue chart. | "One system, seven roles. Each person sees only their own work. The administrator sees the whole hospital." |
| 0:30 | `receptionist` | Dashboard → **Waiting for a bed** → **Kamal Fernando** (urgent, Dr. David Perera) → **Admit** → General Ward → **G-03** → **Admit**. Open **Admissions** to show the bed board. | "The doctor asked for a bed; the front desk gives one. Two people can never be given the same bed, even at the same moment; the database itself refuses." |
| 1:15 | `doctor` | **My patients today** → Kamal Fernando → **Start consultation**. Scroll: vitals, the urgent **TSH** test, and the **Admission** section now showing his bed. Back on the dashboard, **My inpatients** → **Lakshman Herath** → **Admissions** → **Actions** → **Order discharge**. | "The doctor writes the consultation, orders tests and requests admission from one screen. Only the responsible doctor can send a patient home." |
| 2:15 | `lab` | Dashboard → **Next to collect** → Kamal's **TSH** (urgent, listed first) → **Collect**. **Lab Worklist** → **Sample collected** → **Enter result**: `0.2`, `mIU/L`, *abnormal* → **Save**. | "Urgent work comes first. A saved result is final. And the lab sees the test and the patient's age, never the diagnosis." |
| 2:45 | `pharmacist` | **Prescriptions** → **Tharushi Perera** → **Paracetamol** → **Dispense**. Open **Medicines**: Ceftriaxone **low stock**, Ibuprofen **expiring**, Cough Syrup **expired**. | "Stock falls the moment medicine is handed over. Expired stock cannot be dispensed at all." |
| 3:15 | `accountant` | **Billing** → **Create invoice** → **Hiruni Wickramasinghe** → **Create invoice**. Read the lines: consultation, two lab tests, paracetamol, **ICU 1 night** and **General Ward 2 nights**, total **Rs 26,425**. **Add payment** (amount is filled in) → **Record payment** → open the **receipt PDF**. | "Nobody typed these charges. The bill is built from what actually happened: the fee, the tests, the medicine and every night in a bed, at the rate of the ward she was in." |
| 4:15 | `admin` | **Audit Log**: the admission, the result, the dispensing, the payment, each with who and when. Set **Outcome** → *denied* to show refused requests. | "Every action is recorded, including every time someone tried something they were not allowed to do. The log cannot be edited or deleted." |
| 4:45 | | | "That is one patient, from the front desk to the bill, with seven roles each doing their part." |

### If you have extra time

- **Role security:** as `lab`, type `/billing` in the address bar → **Not allowed**.
- **Reports:** as `admin`, **Reports** → **Revenue** → **Download CSV**.
- **Expired stock:** as `pharmacist`, start dispensing any line and open the medicine list: **Cough Syrup** is greyed out as expired and cannot be chosen.

## If something goes wrong

| Problem | What to do |
|---|---|
| Sign-in spins for a long time | The server is waking. Wait up to a minute. Say: "the free hosting sleeps when idle." |
| "Cannot reach the server" | Open the health URL; if it fails, Render is still starting or down. Check the Render dashboard |
| "Too many failed sign-in attempts" | Wait 15 minutes, or restart the server on Render (Manual Deploy → Restart). Use another role meanwhile |
| "Not allowed" after signing in | Choose **Back to Dashboard**. You are on a page from the previous role |
| Kamal Fernando is not waiting for a bed / the names do not match | The data was changed in rehearsal. Reseed: `npm run seed -- --force` |
| **Create invoice** says "still admitted" | That patient is in a bed. Bills wait for discharge, by design. Use Hiruni Wickramasinghe |
| A list shows "Could not load this list" | Choose **Try again**. If it repeats, check the health URL |
| Anything else | Sign out and sign in again. If the data is wrong, reseed |
