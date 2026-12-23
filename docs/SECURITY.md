# Security

What protects the system, and what does not yet. Each control below was tested against the running application, not only read from the code.

## Controls in place

### Authentication and sessions

- **Passwords** are hashed with **bcrypt** (cost 10) and never returned by the API.
- **Sessions** are a signed JWT in a cookie marked `HttpOnly` (page scripts cannot read it), `SameSite=Lax` (not sent on requests started by other sites) and, in production, `Secure` (HTTPS only).
- **Session timeout:** the app signs out after **30 minutes idle**, and every session expires after **1 hour** regardless.
- **Deactivating an account ends its session immediately.** The server reloads the user on every request rather than trusting the token.
- **Sign-in is rate-limited:** after 10 failures for one username, or 50 from one address, within 15 minutes, further attempts are refused. Successful sign-ins are not counted.
- **Sign-in gives the same answer for an unknown user and a wrong password**, so it cannot be used to discover usernames.

### Access control

- **Every API route checks the caller's role on the server.** Hiding a button in the app is only a convenience.
- All access rules live in one file, [`server/constants/permissions.js`](../server/constants/permissions.js).
- Some rules go beyond role: a doctor sees only their own appointments; only the responsible doctor can order a discharge or withdraw an admission request.
- `npm run rbac` checks every role against 62 endpoints and fails on any wrong answer. Last result: **496 of 496 checks passed**.

### Clinical privacy

- Lab, pharmacy, billing and admissions screens **never load diagnoses or clinical notes**. Those parts of the server fetch only what their role needs, so there is nothing to leak by mistake.
- Medical records are readable only by doctors, nurses and the administrator, and **every record view is written to the audit log**.

### Input handling

- **Every write is validated** (types, lengths, formats, real calendar dates).
- **Fields are whitelisted** one by one, nested objects included, so a request cannot set fields it should not (a forged `status`, `total` or `active` is ignored).
- **Search text is escaped** before use, and query parameters are checked, so database operators cannot be injected through the address bar.
- **CSV exports neutralise spreadsheet formulas** (cells starting with `= + - @`), so opening an export cannot run anything.

### Integrity under concurrent use

Enforced by the database, so two people acting at the same moment cannot break them:

| Rule | How |
|---|---|
| One booking per doctor, date and time | Unique index |
| One invoice per visit | Unique index |
| One patient per bed, one active admission per patient | Unique indexes |
| A payment never exceeds the balance | Single conditional update |
| Stock never goes below zero; expired stock is never dispensed | Single conditional update with `$inc` |
| A prescription line is dispensed once | Atomic claim, undone if the stock update fails |

### Server configuration

- **helmet** adds secure HTTP headers (content security policy, HSTS, no sniffing, frame protection) and hides `X-Powered-By`.
- **CORS** allows only the address in `CLIENT_ORIGIN`.
- **In production the server refuses to start** without `CLIENT_ORIGIN`, or with a missing, short (under 32 characters) or example `JWT_SECRET`.
- **Error responses never include stack traces in production**, and internal errors show only "Internal server error".

### Audit log

- Records sign-ins (success, failure, rate-limited), sign-outs, every create, update and deactivate, record views, exports and **every refused request**.
- **Append-only:** the database layer refuses every update and delete, and there is no endpoint to change it.
- Stores identifiers and short summaries only, never passwords, tokens, request bodies or clinical text.
- A failure to write an entry never breaks the user's request.

### Secrets

- `.env` files are not tracked by Git. The full history was checked on 23 Dec 2026, and **no real secret has ever been committed**.

## Known gaps

| Gap | Impact | Mitigation now |
|---|---|---|
| **No password change or reset** | Users cannot change their own password | Reseed with a new `SEED_PASSWORD`; see [FUTURE_WORK.md](FUTURE_WORK.md) |
| **Demo accounts share one password** | Anyone who knows it can sign in as any role | Use a strong `SEED_PASSWORD` for any deployment that others can reach |
| **No screen to manage user accounts** | Accounts come only from the seed | Deactivation works but needs a database change |
| **Non-clinical roles see full patient details** | Lab, pharmacist and accountant can read dates of birth, addresses and phone numbers on the Patients page | Kept by decision; no clinical records are exposed |
| **Every role can see doctors' usernames** | Half of a doctor's sign-in is visible | Rate limiting slows guessing |
| **Sessions cannot be revoked early** | A copied token stays valid until it expires (at most 1 hour) | Deactivating the account still blocks it at once |
| **Idle timeout runs in the browser** | A token used outside the app is limited only by the 1-hour expiry | Short expiry |
| **Rate-limit counts live in server memory** | Reset on restart; not shared between servers | Fine for the single free Render instance |
| **Dispensing is not a database transaction** | If the server crashed mid-dispense, a line could be marked dispensed with no stock change | Rare; the line can be found and corrected |
| **Atlas accepts connections from anywhere** | Required because Render's free tier has no fixed address | Access still needs the database user's password |
| **No multi-factor authentication** | Password alone | — |
| **Dev-only `nodemon` advisories** | Two moderate issues in a development tool; nothing in production | Production dependencies have no known vulnerabilities |
