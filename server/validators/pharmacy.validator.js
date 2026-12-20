const { body } = require("express-validator");
const { MEDICINE_FORMS, PHARMACY_LIMITS } = require("../constants/pharmacy");
const { DATE_PATTERN } = require("../constants/appointment");

// Factories, not shared chains: express-validator chains are mutable.
const medicine = {
  name: () =>
    body("name")
      .trim()
      .notEmpty()
      .withMessage("Medicine name is required")
      .isLength({ max: PHARMACY_LIMITS.NAME })
      .withMessage("Medicine name is too long"),

  genericName: () =>
    body("genericName")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: PHARMACY_LIMITS.NAME }),

  form: () =>
    body("form")
      .optional({ values: "falsy" })
      .isIn(MEDICINE_FORMS)
      .withMessage(`Form must be one of: ${MEDICINE_FORMS.join(", ")}`),

  strength: () =>
    body("strength")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: PHARMACY_LIMITS.SHORT_TEXT }),

  unitPrice: () =>
    body("unitPrice").isFloat({ min: 0 }).withMessage("Unit price must be zero or more"),

  quantity: () =>
    body("quantity")
      .isInt({ min: 0, max: PHARMACY_LIMITS.MAX_QUANTITY })
      .withMessage("Quantity must be a whole number of zero or more"),

  reorderLevel: () =>
    body("reorderLevel")
      .optional({ values: "null" })
      .isInt({ min: 0 })
      .withMessage("Reorder level must be zero or more"),

  batchNo: () =>
    body("batchNo")
      .optional({ values: "falsy" })
      .trim()
      .isLength({ max: PHARMACY_LIMITS.SHORT_TEXT }),

  expiryDate: () =>
    body("expiryDate").matches(DATE_PATTERN).withMessage("Expiry date must be YYYY-MM-DD"),
};

module.exports = {
  medicineCreate: [
    medicine.name(),
    medicine.genericName(),
    medicine.form(),
    medicine.strength(),
    medicine.unitPrice(),
    medicine.quantity(),
    medicine.reorderLevel(),
    medicine.batchNo(),
    medicine.expiryDate(),
  ],

  // quantity is absent on purpose: stock moves only through restock or a
  // dispense, never through a plain edit.
  medicineUpdate: [
    medicine.name().optional(),
    medicine.genericName(),
    medicine.form(),
    medicine.strength(),
    body("unitPrice").optional().isFloat({ min: 0 }).withMessage("Unit price must be zero or more"),
    medicine.reorderLevel(),
    medicine.batchNo(),
    body("expiryDate")
      .optional()
      .matches(DATE_PATTERN)
      .withMessage("Expiry date must be YYYY-MM-DD"),
  ],

  restock: [
    body("quantity")
      .isInt({ min: 1, max: PHARMACY_LIMITS.MAX_QUANTITY })
      .withMessage("Restock quantity must be a whole number of at least 1"),
    medicine.batchNo(),
    body("expiryDate")
      .optional()
      .matches(DATE_PATTERN)
      .withMessage("Expiry date must be YYYY-MM-DD"),
  ],

  dispense: [
    body("medicalRecord").isMongoId().withMessage("A valid medical record is required"),
    body("prescriptionLineId").isMongoId().withMessage("A valid prescription line is required"),
    body("medicine").isMongoId().withMessage("Select a medicine"),
    body("quantity")
      .isInt({ min: 1, max: PHARMACY_LIMITS.MAX_DISPENSE_QUANTITY })
      .withMessage("Quantity must be a whole number of at least 1"),
  ],
};
