const RECORD_STATUSES = Object.freeze({
  DRAFT: "draft",
  FINAL: "final",
});

const RECORD_STATUS_LIST = Object.freeze(Object.values(RECORD_STATUSES));

// Named once so the model, the nurse whitelist and the validator cannot drift
// apart. Adding a vital here is the only change needed to support it.
const VITALS_FIELDS = Object.freeze([
  "bloodPressure",
  "pulse",
  "temperature",
  "weight",
  "height",
  "spo2",
]);

// Fields the owning doctor may set on a draft.
const DOCTOR_EDITABLE_FIELDS = Object.freeze([
  "chiefComplaint",
  "vitals",
  "diagnosis",
  "clinicalNotes",
  "treatmentPlan",
  "followUpDate",
  "prescriptions",
]);

// A nurse records observations only. This is a separate list rather than a
// filtered copy of the doctor's, so widening one cannot silently widen both.
const NURSE_EDITABLE_FIELDS = Object.freeze(["vitals"]);

const PRESCRIPTION_FIELDS = Object.freeze([
  "medicineName",
  "dose",
  "frequency",
  "durationDays",
  "instructions",
]);

const LIMITS = Object.freeze({
  SHORT_TEXT: 200,
  LONG_TEXT: 4000,
  NOTE: 2000,
  MAX_PRESCRIPTIONS: 30,
  MAX_DURATION_DAYS: 365,
});

module.exports = {
  RECORD_STATUSES,
  RECORD_STATUS_LIST,
  VITALS_FIELDS,
  DOCTOR_EDITABLE_FIELDS,
  NURSE_EDITABLE_FIELDS,
  PRESCRIPTION_FIELDS,
  LIMITS,
};
