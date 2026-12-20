const { body, query } = require("express-validator");
const { TIME_PATTERN } = require("../constants/clinical");
const { STATUS_LIST, DATE_PATTERN, MAX_REASON_LENGTH } = require("../constants/appointment");

// Factories, not shared chains: express-validator chains are mutable, so
// calling .optional() on a shared instance would loosen every other use.
const rules = {
  patient: () => body("patient").isMongoId().withMessage("Valid patient is required"),

  doctor: () => body("doctor").isMongoId().withMessage("Valid doctor is required"),

  date: () => body("date").matches(DATE_PATTERN).withMessage("Date must be YYYY-MM-DD"),

  startTime: () => body("startTime").matches(TIME_PATTERN).withMessage("Start time must be HH:mm"),

  reason: () =>
    body("reason")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: MAX_REASON_LENGTH })
      .withMessage("Reason is too long"),

  status: () =>
    body("status")
      .isIn(STATUS_LIST)
      .withMessage(`Status must be one of: ${STATUS_LIST.join(", ")}`),

  cancelReason: () =>
    body("cancelReason")
      .trim()
      .notEmpty()
      .withMessage("A cancellation reason is required")
      .isLength({ max: MAX_REASON_LENGTH })
      .withMessage("Cancellation reason is too long"),

  slotDate: () =>
    query("date").matches(DATE_PATTERN).withMessage("date query must be YYYY-MM-DD"),
};

module.exports = {
  book: [rules.patient(), rules.doctor(), rules.date(), rules.startTime(), rules.reason()],
  reschedule: [rules.date(), rules.startTime()],
  status: [rules.status()],
  cancel: [rules.cancelReason()],
  slots: [rules.slotDate()],
};
