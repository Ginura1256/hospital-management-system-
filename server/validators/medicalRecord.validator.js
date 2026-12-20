const { body } = require("express-validator");
const { DATE_PATTERN } = require("../constants/appointment");
const { LIMITS } = require("../constants/medicalRecord");

// Factories, not shared chains: express-validator chains are mutable, so
// calling .optional() on a shared instance would loosen every other use.
const text = (field, max, label) => () =>
  body(field)
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max })
    .withMessage(`${label} is too long`);

const rules = {
  appointment: () =>
    body("appointment").isMongoId().withMessage("A valid appointment is required"),

  note: () =>
    body("note")
      .trim()
      .notEmpty()
      .withMessage("An addendum note is required")
      .isLength({ max: LIMITS.NOTE })
      .withMessage("Addendum note is too long"),

  followUpDate: () =>
    body("followUpDate")
      .optional({ values: "null" })
      .matches(DATE_PATTERN)
      .withMessage("Follow-up date must be YYYY-MM-DD"),

  bloodPressure: () =>
    body("vitals.bloodPressure")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: 20 })
      .withMessage("Blood pressure is too long"),

  pulse: () =>
    body("vitals.pulse").optional({ values: "null" }).isFloat({ min: 0, max: 400 }),
  temperature: () =>
    body("vitals.temperature").optional({ values: "null" }).isFloat({ min: 20, max: 50 }),
  weight: () =>
    body("vitals.weight").optional({ values: "null" }).isFloat({ min: 0, max: 500 }),
  height: () =>
    body("vitals.height").optional({ values: "null" }).isFloat({ min: 0, max: 300 }),
  spo2: () => body("vitals.spo2").optional({ values: "null" }).isFloat({ min: 0, max: 100 }),

  prescriptions: () =>
    body("prescriptions")
      .optional()
      .isArray({ max: LIMITS.MAX_PRESCRIPTIONS })
      .withMessage(`At most ${LIMITS.MAX_PRESCRIPTIONS} prescription lines`),

  medicineName: () =>
    body("prescriptions.*.medicineName")
      .trim()
      .notEmpty()
      .withMessage("Each prescription line needs a medicine name")
      .isLength({ max: LIMITS.SHORT_TEXT })
      .withMessage("Medicine name is too long"),

  durationDays: () =>
    body("prescriptions.*.durationDays")
      .optional({ values: "null" })
      .isInt({ min: 1, max: LIMITS.MAX_DURATION_DAYS })
      .withMessage(`Duration must be 1 to ${LIMITS.MAX_DURATION_DAYS} days`),

  dose: text("prescriptions.*.dose", LIMITS.SHORT_TEXT, "Dose"),
  frequency: text("prescriptions.*.frequency", LIMITS.SHORT_TEXT, "Frequency"),
  lineInstructions: text("prescriptions.*.instructions", LIMITS.NOTE, "Instructions"),

  chiefComplaint: text("chiefComplaint", LIMITS.LONG_TEXT, "Chief complaint"),
  diagnosis: text("diagnosis", LIMITS.LONG_TEXT, "Diagnosis"),
  clinicalNotes: text("clinicalNotes", LIMITS.LONG_TEXT, "Clinical notes"),
  treatmentPlan: text("treatmentPlan", LIMITS.LONG_TEXT, "Treatment plan"),
};

module.exports = {
  create: [rules.appointment()],

  // Every field optional: a draft is saved repeatedly as the consultation
  // proceeds. The service decides which of them the caller's role may write.
  update: [
    rules.chiefComplaint(),
    rules.diagnosis(),
    rules.clinicalNotes(),
    rules.treatmentPlan(),
    rules.followUpDate(),
    rules.bloodPressure(),
    rules.pulse(),
    rules.temperature(),
    rules.weight(),
    rules.height(),
    rules.spo2(),
    rules.prescriptions(),
    rules.medicineName(),
    rules.dose(),
    rules.frequency(),
    rules.durationDays(),
    rules.lineInstructions(),
  ],

  addendum: [rules.note()],
};
