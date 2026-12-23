// An admission's life: a doctor asks for it, the front desk gives it a bed, a
// doctor says the patient may go, and the ward or desk lets them go.
const ADMISSION_STATUSES = Object.freeze({
  REQUESTED: "requested",
  ADMITTED: "admitted",
  DISCHARGE_ORDERED: "discharge_ordered",
  DISCHARGED: "discharged",
  CANCELLED: "cancelled",
});

const ADMISSION_STATUS_LIST = Object.freeze(Object.values(ADMISSION_STATUSES));

const S = ADMISSION_STATUSES;

// Terminal states are listed with empty arrays rather than omitted, so an
// unknown status is a lookup miss and never "no rules, allow anything".
const ADMISSION_TRANSITIONS = Object.freeze({
  [S.REQUESTED]: Object.freeze([S.ADMITTED, S.CANCELLED]),
  // A doctor may change their mind about a discharge only by not ordering it;
  // once ordered, the next step is leaving. Keeps the flow one-directional.
  [S.ADMITTED]: Object.freeze([S.DISCHARGE_ORDERED]),
  [S.DISCHARGE_ORDERED]: Object.freeze([S.DISCHARGED]),
  [S.DISCHARGED]: Object.freeze([]),
  [S.CANCELLED]: Object.freeze([]),
});

function canTransitionAdmission(from, to) {
  return (ADMISSION_TRANSITIONS[from] || []).includes(to);
}

// The patient is in the building (or about to be): the visit cannot be billed
// yet, and the patient cannot be given a second admission.
const ACTIVE_STATUSES = Object.freeze([S.REQUESTED, S.ADMITTED, S.DISCHARGE_ORDERED]);

// A bed is taken from admission until discharge is completed.
const BED_HOLDING_STATUSES = Object.freeze([S.ADMITTED, S.DISCHARGE_ORDERED]);

const WARD_TYPES = Object.freeze(["general", "icu", "paediatric", "maternity", "surgical", "private"]);

const ADMISSION_LIMITS = Object.freeze({
  WARD_NAME: 80,
  BED_LABEL: 20,
  // Rs 1,000,000 a night is far above any real ward rate; a ceiling stops a
  // mistyped rate from producing a bill nobody can clear.
  MAX_DAILY_RATE: 1000000,
  MAX_BEDS_PER_WARD: 100,
  REASON: 300,
});

const COUNTER_KEY = "admissionNo";

module.exports = {
  ADMISSION_STATUSES,
  ADMISSION_STATUS_LIST,
  ADMISSION_TRANSITIONS,
  ACTIVE_STATUSES,
  BED_HOLDING_STATUSES,
  WARD_TYPES,
  ADMISSION_LIMITS,
  COUNTER_KEY,
  canTransitionAdmission,
};
