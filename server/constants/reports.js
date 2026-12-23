const REPORT_TYPES = Object.freeze(["patients", "appointments", "revenue"]);

// A year, plus one day so a range like 2026-01-01..2027-01-01 that a person
// would call "a year" is accepted.
const MAX_RANGE_DAYS = 366;

// A CSV is the whole range, not one page, so it needs its own ceiling. Beyond
// this the file is truncated and its last line says so.
const CSV_MAX_ROWS = 10000;

// Lower bounds of each age group, as $bucket boundaries. The last boundary is
// an upper limit no real age reaches.
const AGE_BOUNDARIES = Object.freeze([0, 13, 18, 40, 60, 200]);

const AGE_GROUP_LABELS = Object.freeze({
  0: "0-12",
  13: "13-17",
  18: "18-39",
  40: "40-59",
  60: "60+",
});

module.exports = {
  REPORT_TYPES,
  MAX_RANGE_DAYS,
  CSV_MAX_ROWS,
  AGE_BOUNDARIES,
  AGE_GROUP_LABELS,
};
