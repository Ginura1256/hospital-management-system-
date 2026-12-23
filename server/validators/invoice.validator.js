const { body, query } = require("express-validator");
const {
  PAYMENT_METHODS,
  INVOICE_STATUS_LIST,
  BILLING_LIMITS,
} = require("../constants/billing");
const { DATE_PATTERN } = require("../constants/appointment");

// express-validator chains are mutable: calling .optional() on a shared chain
// mutates it for every route that reused it. Each rule is therefore a factory
// returning a fresh chain, the same convention as the other validators here.

// Every client-supplied amount is cents, so it must be a whole number. isInt
// rejects "1500.50" outright rather than letting it round somewhere later.
const amount = (field, label) =>
  body(field)
    .isInt({ min: 1, max: BILLING_LIMITS.MAX_AMOUNT })
    .withMessage(`${label} must be a whole number of cents, greater than zero`)
    .toInt();

const reason = (field, label) =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage(`${label} is required`)
    .isLength({ max: BILLING_LIMITS.REASON })
    .withMessage(`${label} is too long`);

module.exports = {
  create: [
    body("medicalRecord").isMongoId().withMessage("A valid visit is required"),
  ],

  payment: [
    amount("amount", "Payment amount"),
    body("method")
      .isIn(PAYMENT_METHODS)
      .withMessage(`Method must be one of: ${PAYMENT_METHODS.join(", ")}`),
    body("reference")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: BILLING_LIMITS.REFERENCE })
      .withMessage("Reference is too long"),
  ],

  discount: [
    // Zero is allowed here, unlike a payment: setting a discount back to zero
    // is how a mistaken discount is undone before any money is taken.
    body("amount")
      .isInt({ min: 0, max: BILLING_LIMITS.MAX_AMOUNT })
      .withMessage("Discount must be a whole number of cents")
      .toInt(),
    reason("reason", "Discount reason"),
  ],

  void: [reason("voidReason", "Void reason")],

  list: [
    // "open" = unpaid or part paid: a filter value, not a stored status.
    query("status")
      .optional({ values: "falsy" })
      .isIn([...INVOICE_STATUS_LIST, "open"])
      .withMessage(`Status must be one of: ${[...INVOICE_STATUS_LIST, "open"].join(", ")}`),
    query("patient").optional({ values: "falsy" }).isMongoId().withMessage("Invalid patient"),
    query("invoiceNo")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: 20 })
      .withMessage("Invoice number is too long"),
    query("from")
      .optional({ values: "falsy" })
      .matches(DATE_PATTERN)
      .withMessage("From must be YYYY-MM-DD"),
    query("to")
      .optional({ values: "falsy" })
      .matches(DATE_PATTERN)
      .withMessage("To must be YYYY-MM-DD"),
  ],
};
