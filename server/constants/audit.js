// What an audit entry can say. Listed once so the model enum, the route tags
// and the admin filter cannot drift apart.

const AUDIT_OUTCOMES = Object.freeze({
  SUCCESS: "success",
  DENIED: "denied",
  FAILED: "failed",
});

const AUDIT_OUTCOME_LIST = Object.freeze(Object.values(AUDIT_OUTCOMES));

const AUDIT_ACTIONS = Object.freeze([
  "login",
  "logout",
  "create",
  "update",
  "deactivate",
  "view",
  "finalize",
  "addendum",
  "reschedule",
  "status_change",
  "cancel",
  "collect",
  "result",
  "restock",
  "dispense",
  "sync",
  "payment",
  "discount",
  "void",
  "export",
  "admit",
  "transfer",
  "order_discharge",
  "discharge",
  "access_denied",
]);

const AUDIT_ENTITIES = Object.freeze([
  "auth",
  "department",
  "doctor",
  "patient",
  "appointment",
  "medical_record",
  "lab_test",
  "lab_request",
  "medicine",
  "dispensing",
  "invoice",
  "employee",
  "report",
  "audit_log",
  "dashboard",
  "ward",
  "bed",
  "admission",
  // A denial on a path that maps to none of the above.
  "other",
]);

const AUDIT_LIMITS = Object.freeze({
  SUMMARY: 200,
  USER_AGENT: 200,
  USERNAME: 40,
});

// From the first URL segment after /api to the entity a denial is recorded
// against. Only used for 403s on routes that carry no explicit audit tag.
const PATH_ENTITIES = Object.freeze({
  departments: "department",
  doctors: "doctor",
  patients: "patient",
  appointments: "appointment",
  records: "medical_record",
  "lab-tests": "lab_test",
  "lab-requests": "lab_request",
  medicines: "medicine",
  pharmacy: "dispensing",
  invoices: "invoice",
  employees: "employee",
  reports: "report",
  "audit-logs": "audit_log",
  dashboard: "dashboard",
  wards: "ward",
  beds: "bed",
  admissions: "admission",
  auth: "auth",
});

module.exports = {
  AUDIT_OUTCOMES,
  AUDIT_OUTCOME_LIST,
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  AUDIT_LIMITS,
  PATH_ENTITIES,
};
