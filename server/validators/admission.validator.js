const { body, query } = require("express-validator");
const { WARD_TYPES, ADMISSION_STATUS_LIST, ADMISSION_LIMITS } = require("../constants/admission");

// Factories, not shared chains: express-validator chains are mutable, so
// calling .optional() on a shared chain would loosen every route using it.

const wardName = () =>
  body("name")
    .isString().withMessage("Ward name must be text").bail()
    .trim()
    .notEmpty().withMessage("Ward name is required")
    .isLength({ max: ADMISSION_LIMITS.WARD_NAME }).withMessage("Ward name is too long");

const wardType = () =>
  body("type").optional({ values: "falsy" }).isIn(WARD_TYPES).withMessage(`Type must be one of: ${WARD_TYPES.join(", ")}`);

const dailyRate = () =>
  body("dailyRate")
    .isFloat({ min: 0, max: ADMISSION_LIMITS.MAX_DAILY_RATE })
    .withMessage(`Nightly rate must be between 0 and ${ADMISSION_LIMITS.MAX_DAILY_RATE}`)
    .toFloat();

const department = () =>
  body("department").optional({ values: "falsy" }).isMongoId().withMessage("Invalid department");

const bedLabel = () =>
  body("label")
    .isString().withMessage("Bed label must be text").bail()
    .trim()
    .notEmpty().withMessage("Bed label is required")
    .isLength({ max: ADMISSION_LIMITS.BED_LABEL }).withMessage("Bed label is too long")
    .matches(/^[A-Za-z0-9-]+$/).withMessage("Bed label may contain letters, digits and hyphens only");

const outOfService = () =>
  body("outOfService").optional().isBoolean().withMessage("Out of service must be true or false").toBoolean();

const bedId = () => body("bed").isMongoId().withMessage("Choose a bed");

module.exports = {
  wardCreate: [wardName(), wardType(), department(), dailyRate()],
  wardUpdate: [wardName().optional(), wardType(), department(), dailyRate().optional()],

  bedCreate: [body("ward").isMongoId().withMessage("Choose a ward"), bedLabel(), outOfService()],
  bedUpdate: [bedLabel().optional(), outOfService()],

  request: [
    body("medicalRecord").isMongoId().withMessage("A valid consultation is required"),
    body("wardType").optional({ values: "falsy" }).isIn(WARD_TYPES).withMessage("Unknown ward type"),
    body("urgency").optional({ values: "falsy" }).isIn(["routine", "urgent"]).withMessage("Urgency must be routine or urgent"),
  ],

  admit: [bedId()],
  transfer: [bedId()],

  cancel: [
    body("cancelReason")
      .optional({ values: "falsy" })
      .isString().withMessage("Reason must be text").bail()
      .trim()
      .isLength({ max: ADMISSION_LIMITS.REASON }).withMessage("Reason is too long"),
  ],

  list: [
    query("status").optional({ values: "falsy" }).isIn(ADMISSION_STATUS_LIST).withMessage("Unknown status"),
    query("patient").optional({ values: "falsy" }).isMongoId().withMessage("Invalid patient"),
    query("medicalRecord").optional({ values: "falsy" }).isMongoId().withMessage("Invalid record"),
    query("ward").optional({ values: "falsy" }).isMongoId().withMessage("Invalid ward"),
    query("mine").optional({ values: "falsy" }).isIn(["true", "false"]).withMessage("mine must be true or false"),
  ],
};
