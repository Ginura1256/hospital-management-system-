const MEDICINE_FORMS = Object.freeze([
  "tablet",
  "capsule",
  "syrup",
  "injection",
  "cream",
  "ointment",
  "drops",
  "inhaler",
  "other",
]);

// A medicine inside this window is flagged as expiring, not blocked. Only a
// date already past stops a dispense.
const EXPIRY_WARNING_DAYS = 30;

const PHARMACY_LIMITS = Object.freeze({
  NAME: 150,
  SHORT_TEXT: 100,
  MAX_QUANTITY: 1000000,
  MAX_DISPENSE_QUANTITY: 10000,
});

module.exports = { MEDICINE_FORMS, EXPIRY_WARNING_DAYS, PHARMACY_LIMITS };
