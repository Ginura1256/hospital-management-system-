// Mirrors server/constants/permissions.js. This copy decides what the UI offers;
// it is NOT access control. The server rejects anything this file gets wrong.
const ALL_STAFF = [
  "admin",
  "doctor",
  "nurse",
  "receptionist",
  "lab",
  "pharmacist",
  "accountant",
];

export const PERMISSIONS = {
  departments: { read: ALL_STAFF, write: ["admin"] },
  doctors: { read: ALL_STAFF, write: ["admin"] },
  patients: { read: ALL_STAFF, write: ["admin", "receptionist", "nurse"] },
  appointments: {
    read: ["admin", "receptionist", "nurse", "doctor"],
    write: ["admin", "receptionist"],
  },
  medicalRecords: {
    // Wider than appointments on purpose: continuity of care means a doctor
    // reads every patient's history, not only their own patients'.
    read: ["admin", "doctor", "nurse"],
    write: ["doctor"],
    vitals: ["doctor", "nurse"],
  },
  labTests: {
    read: ["admin", "lab", "doctor"],
    write: ["admin", "lab"],
  },
  labRequests: {
    read: ["admin", "lab", "doctor"],
    create: ["doctor"],
    process: ["lab"],
    cancel: ["doctor"],
  },
  medicines: {
    read: ["admin", "pharmacist", "doctor"],
    write: ["admin", "pharmacist"],
  },
  pharmacy: {
    read: ["admin", "pharmacist"],
    dispense: ["admin", "pharmacist"],
  },
  invoices: {
    read: ["admin", "accountant", "receptionist"],
    create: ["accountant", "receptionist"],
    payment: ["accountant", "receptionist"],
    // Writing money off and cancelling a bill belong to accounts. Admin reads
    // billing and changes none of it.
    discount: ["accountant"],
    void: ["accountant"],
    sync: ["accountant", "receptionist"],
  },
  dashboard: {
    read: ALL_STAFF,
    revenue: ["admin", "accountant"],
  },
  reports: {
    patients: ["admin", "receptionist"],
    appointments: ["admin", "receptionist"],
    revenue: ["admin", "accountant"],
  },
  employees: {
    read: ["admin"],
    write: ["admin"],
  },
  auditLogs: {
    read: ["admin"],
  },
  wards: {
    read: ["admin", "doctor", "nurse", "receptionist"],
    write: ["admin"],
  },
  beds: {
    read: ["admin", "doctor", "nurse", "receptionist"],
    write: ["admin"],
  },
  admissions: {
    read: ["admin", "doctor", "nurse", "receptionist"],
    request: ["doctor"],
    admit: ["receptionist"],
    transfer: ["nurse"],
    orderDischarge: ["doctor"],
    discharge: ["nurse", "receptionist"],
    cancel: ["doctor", "receptionist"],
  },
};

// The reports a role may open, in the order the tabs show them.
export function reportsFor(role) {
  return ["patients", "appointments", "revenue"].filter((type) =>
    PERMISSIONS.reports[type].includes(role)
  );
}

export function canEditVitals(role) {
  return PERMISSIONS.medicalRecords.vitals.includes(role);
}

export function can(role, resource, action) {
  return PERMISSIONS[resource]?.[action]?.includes(role) ?? false;
}

// A doctor sees only their own appointments and may only mark them completed.
export const SELF_SCOPED_ROLES = ["doctor"];

export function isSelfScoped(role) {
  return SELF_SCOPED_ROLES.includes(role);
}

export function canRead(role, resource) {
  return PERMISSIONS[resource]?.read.includes(role) ?? false;
}

export function canWrite(role, resource) {
  return PERMISSIONS[resource]?.write.includes(role) ?? false;
}
