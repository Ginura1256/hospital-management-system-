const { BILLING_LIMITS } = require("../constants/billing");

// Every amount on an invoice is an integer number of cents. Floats cannot hold
// 0.1 exactly, so a few additions of rupee amounts drift, and a balance that
// should be zero reads as 0.00000000001 and an invoice never settles.
//
// Phases 2 and 5 store their prices as rupees (Doctor.consultationFee,
// LabTest.price, LabRequest.priceAtRequest, Dispensing.totalPrice). toCents is
// the ONLY place those become cents. Keeping the conversion to one function
// means there is one rounding rule in the system, not one per call site.

function toCents(rupees) {
  if (typeof rupees !== "number" || !Number.isFinite(rupees)) {
    throw new TypeError(`Cannot convert ${rupees} to cents`);
  }
  // Math.round, not trunc: 149.99 * 100 is 14998.999999999998 in binary
  // floating point, and truncating would silently lose a cent per line.
  return Math.round(rupees * 100);
}

function fromCents(cents) {
  return cents / 100;
}

// For PDFs and any server-rendered text. The UI has its own copy; this one
// exists so a PDF never depends on the client.
function formatCents(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const rupees = Math.floor(abs / 100);
  const paise = String(abs % 100).padStart(2, "0");
  return `${sign}${rupees.toLocaleString("en-US")}.${paise}`;
}

// Guard for anything arriving from a client. Validators check the request body,
// but services are also called by the seed and by other services, so the rule
// is enforced where the money is actually used.
function assertAmount(cents, label = "Amount") {
  if (!Number.isInteger(cents)) {
    throw new TypeError(`${label} must be an integer number of cents`);
  }
  if (cents < 0) {
    throw new RangeError(`${label} cannot be negative`);
  }
  if (cents > BILLING_LIMITS.MAX_AMOUNT) {
    throw new RangeError(`${label} exceeds the maximum allowed`);
  }
  return cents;
}

module.exports = { toCents, fromCents, formatCents, assertAmount };
