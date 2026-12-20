const { body } = require("express-validator");
const { SAMPLE_TYPES, PRIORITIES, RESULT_FLAGS, LAB_LIMITS } = require("../constants/lab");

// Factories, not shared chains: express-validator chains are mutable, so
// calling .optional() on a shared instance would loosen every other use.
const test = {
  name: () =>
    body("name")
      .trim()
      .notEmpty()
      .withMessage("Test name is required")
      .isLength({ max: LAB_LIMITS.NAME })
      .withMessage("Test name is too long"),

  code: () =>
    body("code")
      .trim()
      .notEmpty()
      .withMessage("Test code is required")
      .isLength({ max: LAB_LIMITS.CODE })
      .withMessage("Test code is too long")
      .matches(/^[A-Za-z0-9-]+$/)
      .withMessage("Test code may contain letters, numbers and hyphens only"),

  price: () =>
    body("price").isFloat({ min: 0 }).withMessage("Price must be zero or more"),

  sampleType: () =>
    body("sampleType")
      .optional({ values: "falsy" })
      .isIn(SAMPLE_TYPES)
      .withMessage(`Sample type must be one of: ${SAMPLE_TYPES.join(", ")}`),

  referenceRange: () =>
    body("referenceRange")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: LAB_LIMITS.SHORT_TEXT })
      .withMessage("Reference range is too long"),
};

const request = {
  medicalRecord: () =>
    body("medicalRecord").isMongoId().withMessage("A valid medical record is required"),

  tests: () =>
    body("tests")
      .isArray({ min: 1, max: LAB_LIMITS.MAX_TESTS_PER_REQUEST })
      .withMessage(`Select between 1 and ${LAB_LIMITS.MAX_TESTS_PER_REQUEST} tests`),

  testId: () => body("tests.*").isMongoId().withMessage("Invalid test selected"),

  priority: () =>
    body("priority")
      .optional({ values: "falsy" })
      .isIn(PRIORITIES)
      .withMessage(`Priority must be one of: ${PRIORITIES.join(", ")}`),

  clinicalNote: () =>
    body("clinicalNote")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: LAB_LIMITS.NOTE })
      .withMessage("Clinical note is too long"),

  resultValue: () =>
    body("resultValue")
      .trim()
      .notEmpty()
      .withMessage("A result value is required")
      .isLength({ max: LAB_LIMITS.SHORT_TEXT })
      .withMessage("Result value is too long"),

  resultUnit: () =>
    body("resultUnit").optional({ values: "falsy" }).trim().isLength({ max: 40 }),

  resultNotes: () =>
    body("resultNotes")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: LAB_LIMITS.NOTE }),

  flag: () =>
    body("flag")
      .optional({ values: "falsy" })
      .isIn(RESULT_FLAGS)
      .withMessage(`Flag must be one of: ${RESULT_FLAGS.join(", ")}`),

  cancelReason: () =>
    body("cancelReason")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: LAB_LIMITS.NOTE }),
};

module.exports = {
  testCreate: [
    test.name(),
    test.code(),
    test.price(),
    test.sampleType(),
    test.referenceRange(),
  ],
  testUpdate: [
    test.name().optional(),
    test.code().optional(),
    body("price").optional().isFloat({ min: 0 }).withMessage("Price must be zero or more"),
    test.sampleType(),
    test.referenceRange(),
  ],
  requestCreate: [
    request.medicalRecord(),
    request.tests(),
    request.testId(),
    request.priority(),
    request.clinicalNote(),
  ],
  resultEntry: [
    request.resultValue(),
    request.resultUnit(),
    request.resultNotes(),
    request.flag(),
  ],
  cancel: [request.cancelReason()],
};
