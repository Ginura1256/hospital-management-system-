const APPOINTMENT_STATUSES = Object.freeze({
  SCHEDULED: "scheduled",
  CHECKED_IN: "checked_in",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  NO_SHOW: "no_show",
});

const STATUS_LIST = Object.freeze(Object.values(APPOINTMENT_STATUSES));

// Allowed status moves. Anything not listed here is rejected, including a move
// to the status a document already holds. The three terminal states are present
// with empty arrays rather than omitted, so an unknown status is a lookup miss
// and not an accidental "no rules, allow everything".
const TRANSITIONS = Object.freeze({
  [APPOINTMENT_STATUSES.SCHEDULED]: Object.freeze([
    APPOINTMENT_STATUSES.CHECKED_IN,
    APPOINTMENT_STATUSES.CANCELLED,
    APPOINTMENT_STATUSES.NO_SHOW,
  ]),
  [APPOINTMENT_STATUSES.CHECKED_IN]: Object.freeze([
    APPOINTMENT_STATUSES.COMPLETED,
    APPOINTMENT_STATUSES.CANCELLED,
  ]),
  [APPOINTMENT_STATUSES.COMPLETED]: Object.freeze([]),
  [APPOINTMENT_STATUSES.CANCELLED]: Object.freeze([]),
  [APPOINTMENT_STATUSES.NO_SHOW]: Object.freeze([]),
});

// Reaching one of these releases the slot: isActive goes false, which drops the
// document out of the unique partial index so the time can be booked again.
// checked_in and completed deliberately keep the slot held.
const SLOT_FREEING_STATUSES = Object.freeze([
  APPOINTMENT_STATUSES.CANCELLED,
  APPOINTMENT_STATUSES.NO_SHOW,
]);

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Dates and times are stored as plain strings, but "is this in the past" still
// needs a reference point. The server may run in UTC (Render does), so the
// clinic's own zone is pinned here rather than inherited from the host.
const CLINIC_TIMEZONE = "Asia/Colombo";

const MAX_REASON_LENGTH = 500;

function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

function freesSlot(status) {
  return SLOT_FREEING_STATUSES.includes(status);
}

module.exports = {
  APPOINTMENT_STATUSES,
  STATUS_LIST,
  TRANSITIONS,
  SLOT_FREEING_STATUSES,
  DATE_PATTERN,
  CLINIC_TIMEZONE,
  MAX_REASON_LENGTH,
  canTransition,
  freesSlot,
};
