import { PERMISSIONS } from "./permissions";

// Which roles may open each page. The router's guards and the login page's
// "return to where you were" both read this, so the two can never disagree.
// Like everything on the client it is courtesy, not protection: the server
// enforces the same rules on every request behind these pages.

const P = PERMISSIONS;
const ALL = P.dashboard.read;

export const ROUTE_ROLES = {
  dashboard: ALL,
  patients: P.patients.read,
  writesPatients: P.patients.write,
  doctors: P.doctors.read,
  appointments: P.appointments.read,
  records: P.medicalRecords.read,
  // A consultation is opened by the clinician who works in it. Admin reads
  // finished records, but has no business in a live consultation screen.
  consultation: P.medicalRecords.vitals,
  labCatalogue: P.labTests.write,
  // The bench plus admin oversight; a doctor follows orders from the consultation.
  labWorklist: [...new Set([...P.labRequests.process, "admin"])],
  medicines: P.medicines.read,
  pharmacyQueue: P.pharmacy.read,
  // Clinical roles are absent from billing entirely.
  billing: P.invoices.read,
  // Any role with at least one report; the page shows only that role's tabs.
  reports: [...new Set(Object.values(P.reports).flat())],
  departments: P.departments.write,
  staff: P.employees.read,
  audit: P.auditLogs.read,
  admissions: P.admissions.read,
  // Managing wards and beds is admin's; everyone else sees them on the board.
  wards: P.wards.write,
};

// Most specific first: /patients/new must match before /patients.
const PATHS = [
  [/^\/dashboard\/?$/, ROUTE_ROLES.dashboard],
  [/^\/patients\/new\/?$/, ROUTE_ROLES.writesPatients],
  [/^\/patients\/[^/]+\/edit\/?$/, ROUTE_ROLES.writesPatients],
  [/^\/patients(\/[^/]+)?\/?$/, ROUTE_ROLES.patients],
  [/^\/doctors\/?$/, ROUTE_ROLES.doctors],
  [/^\/appointments\/?$/, ROUTE_ROLES.appointments],
  [/^\/records\/[^/]+\/?$/, ROUTE_ROLES.records],
  [/^\/consultations\/[^/]+\/?$/, ROUTE_ROLES.consultation],
  [/^\/lab\/worklist\/?$/, ROUTE_ROLES.labWorklist],
  [/^\/lab\/catalogue\/?$/, ROUTE_ROLES.labCatalogue],
  [/^\/pharmacy\/medicines\/?$/, ROUTE_ROLES.medicines],
  [/^\/pharmacy\/queue\/?$/, ROUTE_ROLES.pharmacyQueue],
  [/^\/billing(\/[^/]+)?\/?$/, ROUTE_ROLES.billing],
  [/^\/reports\/?$/, ROUTE_ROLES.reports],
  [/^\/departments\/?$/, ROUTE_ROLES.departments],
  [/^\/staff\/?$/, ROUTE_ROLES.staff],
  [/^\/audit\/?$/, ROUTE_ROLES.audit],
  [/^\/admissions\/?$/, ROUTE_ROLES.admissions],
  [/^\/wards\/?$/, ROUTE_ROLES.wards],
];

// True if this role may open this path. An unknown path is false, so the
// caller falls back to the dashboard instead of sending anyone to a 404.
export function canOpen(role, fullPath) {
  if (!role || typeof fullPath !== "string") return false;
  const path = fullPath.split(/[?#]/)[0];
  const match = PATHS.find(([pattern]) => pattern.test(path));
  return Boolean(match && match[1].includes(role));
}
