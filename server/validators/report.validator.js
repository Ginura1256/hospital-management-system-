const { query } = require("express-validator");
const { isValidCalendarDate } = require("../utils/datetime");
const { MAX_RANGE_DAYS } = require("../constants/reports");

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(from, to) {
  // Both are calendar dates, so UTC midnight on each gives an exact count of
  // days with no timezone involved.
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

const calendarDate = (field, label) =>
  query(field)
    .exists({ values: "falsy" })
    .withMessage(`${label} date is required`)
    .bail()
    .isString()
    .withMessage(`${label} date must be text`)
    .bail()
    .custom((value) => {
      if (!isValidCalendarDate(value)) throw new Error(`${label} date must be a real date, YYYY-MM-DD`);
      return true;
    });

module.exports = {
  range: [
    calendarDate("from", "From"),
    calendarDate("to", "To"),
    query("to").custom((to, { req }) => {
      const { from } = req.query;
      // Only judged once both are valid; their own messages cover the rest.
      if (!isValidCalendarDate(from) || !isValidCalendarDate(to)) return true;

      if (from > to) throw new Error("From date must be on or before the to date");

      // Inclusive count: 2026-01-01 to 2026-01-01 is one day.
      if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) {
        throw new Error(`A report can cover at most ${MAX_RANGE_DAYS} days`);
      }
      return true;
    }),
    query("format")
      .optional({ values: "falsy" })
      .isIn(["json", "csv"])
      .withMessage("Format must be json or csv"),
  ],
};
