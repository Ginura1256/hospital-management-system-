const LAB_STATUSES = Object.freeze({
  REQUESTED: "requested",
  SAMPLE_COLLECTED: "sample_collected",
  RESULTED: "resulted",
  CANCELLED: "cancelled",
});

const LAB_STATUS_LIST = Object.freeze(Object.values(LAB_STATUSES));

// Terminal states are listed with empty arrays rather than omitted, so an
// unknown status is a lookup miss and never "no rules, allow anything".
const LAB_TRANSITIONS = Object.freeze({
  [LAB_STATUSES.REQUESTED]: Object.freeze([
    LAB_STATUSES.SAMPLE_COLLECTED,
    LAB_STATUSES.CANCELLED,
  ]),
  [LAB_STATUSES.SAMPLE_COLLECTED]: Object.freeze([LAB_STATUSES.RESULTED]),
  [LAB_STATUSES.RESULTED]: Object.freeze([]),
  [LAB_STATUSES.CANCELLED]: Object.freeze([]),
});

const PRIORITIES = Object.freeze(["routine", "urgent"]);

const RESULT_FLAGS = Object.freeze(["normal", "abnormal", "critical"]);

const SAMPLE_TYPES = Object.freeze([
  "blood",
  "urine",
  "stool",
  "swab",
  "sputum",
  "tissue",
  "other",
]);

const LAB_LIMITS = Object.freeze({
  NAME: 150,
  CODE: 20,
  SHORT_TEXT: 200,
  NOTE: 1000,
  MAX_TESTS_PER_REQUEST: 20,
});

function canTransitionLab(from, to) {
  return (LAB_TRANSITIONS[from] || []).includes(to);
}

module.exports = {
  LAB_STATUSES,
  LAB_STATUS_LIST,
  LAB_TRANSITIONS,
  PRIORITIES,
  RESULT_FLAGS,
  SAMPLE_TYPES,
  LAB_LIMITS,
  canTransitionLab,
};
