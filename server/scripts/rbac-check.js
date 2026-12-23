#!/usr/bin/env node
/**
 * Role-based access check.
 *
 * Logs in as every seeded role, calls each endpoint in MATRIX, and compares
 * what happened with what the matrix says should happen. Prints a PASS/FAIL
 * table and exits non-zero if any cell fails.
 *
 *   node scripts/rbac-check.js                      # http://localhost:5000/api
 *   node scripts/rbac-check.js https://x.netlify.app/api
 *   RBAC_BASE_URL=... SEED_PASSWORD=... node scripts/rbac-check.js
 *
 * SAFE AGAINST A LIVE SERVER: it never creates, changes or deletes anything.
 *   - Reads use real ids, and "allowed" means a 2xx answer.
 *   - Writes are probes. Create routes get an empty body, which every write
 *     validator rejects with 400. Routes taking an id get an id that does not
 *     exist, so an allowed role reaches the service and gets 404. Either way
 *     nothing is written, and "allowed" means "got past authorization": any
 *     answer except 401 or 403.
 *   - "Not allowed" always means exactly 403.
 *   - With no cookie at all, every endpoint must answer 401.
 *
 * Each denied probe is recorded in the audit log as an access denial. That is
 * the log doing its job, not a side effect to avoid.
 */

const BASE = (process.argv[2] || process.env.RBAC_BASE_URL || "http://localhost:5000/api").replace(/\/$/, "");
const PASSWORD = process.env.SEED_PASSWORD || "Demo@1234";

const ROLES = ["admin", "doctor", "nurse", "receptionist", "lab", "pharmacist", "accountant"];

// An id no document has. Used for every write probe that takes an id.
const NONE = "000000000000000000000000";

// --------------------------------------------------------------------------
// THE MATRIX. One line per endpoint: method, path, and the roles allowed.
// Edit this object to change what is expected; nothing else needs to change.
// Placeholders in braces are filled from real data before the run.
// --------------------------------------------------------------------------
const ALL = ROLES;
const MATRIX = [
  // auth and dashboard
  { method: "GET", path: "/auth/me", allow: ALL },
  { method: "GET", path: "/dashboard", allow: ALL },
  { method: "GET", path: "/dashboard/revenue-7-days", allow: ["admin", "accountant"] },

  // phase 2: core records
  { method: "GET", path: "/departments", allow: ALL },
  { method: "POST", path: "/departments", allow: ["admin"] },
  { method: "GET", path: "/doctors", allow: ALL },
  { method: "GET", path: "/doctors/{doctorId}/slots?date={today}", allow: ["admin", "doctor", "nurse", "receptionist"] },
  { method: "GET", path: "/patients", allow: ALL },
  { method: "GET", path: "/patients/{patientId}", allow: ALL },
  { method: "POST", path: "/patients", allow: ["admin", "receptionist", "nurse"] },
  { method: "DELETE", path: `/patients/${NONE}`, allow: ["admin", "receptionist", "nurse"] },

  // phase 3: appointments
  { method: "GET", path: "/appointments", allow: ["admin", "doctor", "nurse", "receptionist"] },
  { method: "POST", path: "/appointments", allow: ["admin", "receptionist"] },
  { method: "PATCH", path: `/appointments/${NONE}/status`, allow: ["admin", "doctor", "receptionist"] },
  { method: "PATCH", path: `/appointments/${NONE}/cancel`, allow: ["admin", "receptionist"] },

  // phase 4: medical records
  { method: "GET", path: "/patients/{patientId}/records", allow: ["admin", "doctor", "nurse"] },
  { method: "GET", path: "/records/{recordId}", allow: ["admin", "doctor", "nurse"] },
  { method: "GET", path: "/records/{recordId}/lab-requests", allow: ["admin", "doctor", "nurse"] },
  { method: "POST", path: "/records", allow: ["doctor"] },
  { method: "PATCH", path: `/records/${NONE}`, allow: ["doctor", "nurse"] },
  { method: "PATCH", path: `/records/${NONE}/finalize`, allow: ["doctor"] },
  { method: "POST", path: `/records/${NONE}/addenda`, allow: ["doctor"] },

  // phase 5: laboratory and pharmacy
  { method: "GET", path: "/lab-tests", allow: ["admin", "doctor", "lab"] },
  { method: "POST", path: "/lab-tests", allow: ["admin", "lab"] },
  { method: "GET", path: "/lab-requests", allow: ["admin", "doctor", "lab"] },
  { method: "POST", path: "/lab-requests", allow: ["doctor"] },
  { method: "PATCH", path: `/lab-requests/${NONE}/collect`, allow: ["lab"] },
  { method: "PATCH", path: `/lab-requests/${NONE}/result`, allow: ["lab"] },
  { method: "GET", path: "/medicines", allow: ["admin", "doctor", "pharmacist"] },
  { method: "POST", path: "/medicines", allow: ["admin", "pharmacist"] },
  { method: "PATCH", path: `/medicines/${NONE}/restock`, allow: ["admin", "pharmacist"] },
  { method: "GET", path: "/pharmacy/prescriptions", allow: ["admin", "pharmacist"] },
  { method: "GET", path: "/pharmacy/alerts", allow: ["admin", "pharmacist"] },
  { method: "POST", path: "/pharmacy/dispense", allow: ["admin", "pharmacist"] },

  // phase 6: billing
  { method: "GET", path: "/invoices", allow: ["admin", "accountant", "receptionist"] },
  { method: "GET", path: "/invoices/{invoiceId}", allow: ["admin", "accountant", "receptionist"] },
  { method: "GET", path: "/invoices/{invoiceId}/pdf", allow: ["admin", "accountant", "receptionist"] },
  { method: "GET", path: "/invoices/billable", allow: ["accountant", "receptionist"] },
  { method: "POST", path: "/invoices", allow: ["accountant", "receptionist"] },
  { method: "POST", path: `/invoices/${NONE}/sync`, allow: ["accountant", "receptionist"] },
  { method: "POST", path: `/invoices/${NONE}/payments`, allow: ["accountant", "receptionist"] },
  { method: "PATCH", path: `/invoices/${NONE}/discount`, allow: ["accountant"] },
  { method: "PATCH", path: `/invoices/${NONE}/void`, allow: ["accountant"] },

  // phase 7: reports, staff, audit
  { method: "GET", path: "/reports/patients?from={weekAgo}&to={today}", allow: ["admin", "receptionist"] },
  { method: "GET", path: "/reports/appointments?from={weekAgo}&to={today}", allow: ["admin", "receptionist"] },
  { method: "GET", path: "/reports/revenue?from={weekAgo}&to={today}", allow: ["admin", "accountant"] },
  { method: "GET", path: "/employees", allow: ["admin"] },
  { method: "POST", path: "/employees", allow: ["admin"] },
  { method: "DELETE", path: `/employees/${NONE}`, allow: ["admin"] },
  { method: "GET", path: "/audit-logs", allow: ["admin"] },

  // admissions: wards and beds are admin-managed reference data
  { method: "GET", path: "/wards", allow: ["admin", "doctor", "nurse", "receptionist"] },
  { method: "POST", path: "/wards", allow: ["admin"] },
  { method: "GET", path: "/beds", allow: ["admin", "doctor", "nurse", "receptionist"] },
  { method: "POST", path: "/beds", allow: ["admin"] },
  { method: "GET", path: "/admissions", allow: ["admin", "doctor", "nurse", "receptionist"] },
  { method: "GET", path: "/admissions/bed-board", allow: ["admin", "doctor", "nurse", "receptionist"] },
  // the doctor requests; the receptionist assigns the bed; the nurse moves
  // patients; the doctor orders discharge; ward or desk completes it
  { method: "POST", path: "/admissions", allow: ["doctor"] },
  { method: "PATCH", path: `/admissions/${NONE}/admit`, allow: ["receptionist"] },
  { method: "PATCH", path: `/admissions/${NONE}/transfer`, allow: ["nurse"] },
  { method: "PATCH", path: `/admissions/${NONE}/order-discharge`, allow: ["doctor"] },
  { method: "PATCH", path: `/admissions/${NONE}/discharge`, allow: ["nurse", "receptionist"] },
  { method: "PATCH", path: `/admissions/${NONE}/cancel`, allow: ["doctor", "receptionist"] },
];

// --------------------------------------------------------------------------

function clinicDate(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 86400000).toLocaleDateString("en-CA", {
    timeZone: "Asia/Colombo",
  });
}

async function login(username) {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: PASSWORD }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`login as ${username} failed: ${res.status} ${body.message || ""}`);
  }
  return res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

async function request(cookie, method, path) {
  const isWrite = method !== "GET";
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(cookie && { Cookie: cookie }),
      ...(isWrite && { "Content-Type": "application/json" }),
    },
    // Empty body on every write: validation rejects it, so nothing is written.
    ...(isWrite && { body: "{}" }),
    redirect: "manual",
  });
  // Drain the body so the connection is released.
  await res.arrayBuffer().catch(() => null);
  return res.status;
}

async function getJson(cookie, path) {
  const res = await fetch(`${BASE}${path}`, { headers: { Cookie: cookie } });
  if (!res.ok) throw new Error(`setup: GET ${path} returned ${res.status}`);
  return res.json();
}

// Real ids for the read endpoints, fetched as admin.
async function resolvePlaceholders(adminCookie) {
  const [patients, doctors, invoices] = await Promise.all([
    getJson(adminCookie, "/patients?limit=1"),
    getJson(adminCookie, "/doctors?limit=1"),
    getJson(adminCookie, "/invoices?limit=1"),
  ]);

  const values = {
    patientId: patients.items?.[0]?._id,
    doctorId: doctors.items?.[0]?._id,
    invoiceId: invoices.items?.[0]?._id,
    recordId: invoices.items?.[0]?.medicalRecord,
    today: clinicDate(0),
    weekAgo: clinicDate(-6),
  };

  const missing = Object.entries(values).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) {
    throw new Error(`setup: no data for ${missing.join(", ")} - is the database seeded?`);
  }
  return values;
}

function fill(path, values) {
  return path.replace(/\{(\w+)\}/g, (_m, key) => values[key]);
}

function judge(method, status, allowed) {
  if (!allowed) return status === 403;
  if (method === "GET") return status >= 200 && status < 300;
  // A write probe passes authorization when it is anything but 401/403.
  return status !== 401 && status !== 403;
}

function expectation(method, allowed) {
  if (!allowed) return "403";
  return method === "GET" ? "2xx" : "not 401/403";
}

(async () => {
  console.log(`RBAC check against ${BASE}\n`);

  const cookies = {};
  for (const role of ROLES) cookies[role] = await login(role);
  const values = await resolvePlaceholders(cookies.admin);

  const columns = [...ROLES, "anonymous"];
  const failures = [];
  const rows = [];

  for (const entry of MATRIX) {
    const path = fill(entry.path, values);
    const cells = {};

    for (const role of ROLES) {
      const allowed = entry.allow.includes(role);
      const status = await request(cookies[role], entry.method, path);
      const pass = judge(entry.method, status, allowed);
      cells[role] = { pass, status, allowed };
      if (!pass) {
        failures.push(`${entry.method} ${entry.path} as ${role}: got ${status}, expected ${expectation(entry.method, allowed)}`);
      }
    }

    // No cookie at all: every protected endpoint must refuse with 401.
    const anon = await request(null, entry.method, path);
    cells.anonymous = { pass: anon === 401, status: anon, allowed: false };
    if (anon !== 401) failures.push(`${entry.method} ${entry.path} with no session: got ${anon}, expected 401`);

    rows.push({ label: `${entry.method.padEnd(6)} ${entry.path}`, cells });
  }

  // ---- table
  const labelWidth = Math.max(...rows.map((r) => r.label.length), 8);
  const cellWidth = 13;
  const header = "".padEnd(labelWidth) + " | " + columns.map((c) => c.slice(0, cellWidth).padEnd(cellWidth)).join(" ");
  console.log(header);
  console.log("-".repeat(header.length));

  for (const row of rows) {
    const line = columns
      .map((col) => {
        const { pass, status, allowed } = row.cells[col];
        // "ok 200" for allowed, "-- 403" for correctly denied, FAIL otherwise.
        const tag = pass ? (allowed ? "ok" : "--") : "FAIL";
        return `${tag} ${status}`.padEnd(cellWidth);
      })
      .join(" ");
    console.log(`${row.label.padEnd(labelWidth)} | ${line}`);
  }

  const total = rows.length * columns.length;
  console.log(`\nok = allowed and reached   -- = correctly refused   FAIL = wrong answer`);
  console.log(`${total - failures.length}/${total} cells passed across ${rows.length} endpoints and ${columns.length} callers`);

  if (failures.length) {
    console.log(`\n${failures.length} FAILED:`);
    failures.forEach((f) => console.log(`  - ${f}`));
    process.exit(1);
  }
  console.log("\nAll cells PASS: no role reached anything it should not.");
})().catch((err) => {
  console.error(`\nRBAC check could not run: ${err.message}`);
  process.exit(2);
});
