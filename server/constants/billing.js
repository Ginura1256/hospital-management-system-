// Invoice lifecycle. unpaid -> partial -> paid is driven by the balance, not by
// a client-supplied status; void is a terminal side exit.
const INVOICE_STATUSES = Object.freeze({
  UNPAID: "unpaid",
  PARTIAL: "partial",
  PAID: "paid",
  VOID: "void",
});

const INVOICE_STATUS_LIST = Object.freeze(Object.values(INVOICE_STATUSES));

// What a line item is for. Mirrors the three places a charge can come from.
const LINE_TYPES = Object.freeze(["consultation", "lab", "pharmacy", "admission"]);

// Which collection a line item was derived from. Paired with sourceId, this is
// what makes a charge identifiable and therefore un-addable twice.
const SOURCE_TYPES = Object.freeze({
  APPOINTMENT: "appointment",
  LAB_REQUEST: "labRequest",
  DISPENSING: "dispensing",
  // One closed stay in one bed: a transfer produces two charges, each at the
  // rate of the ward the patient was in.
  ADMISSION_STAY: "admissionStay",
});

const SOURCE_TYPE_LIST = Object.freeze(Object.values(SOURCE_TYPES));

const PAYMENT_METHODS = Object.freeze(["cash", "card", "bank_transfer"]);

const BILLING_LIMITS = Object.freeze({
  DESCRIPTION: 160,
  REASON: 300,
  REFERENCE: 80,
  // Rs 10,000,000.00 in cents. A ceiling on any single amount, so a typo
  // cannot create an invoice nobody can ever clear.
  MAX_AMOUNT: 1000000000,
  MAX_LINE_ITEMS: 100,
});

// Counter keys. Counter.next() is the same atomic $inc that issues patient ids.
const COUNTERS = Object.freeze({
  INVOICE: "invoiceNo",
  RECEIPT: "receiptNo",
});

// A paid or void invoice is a closed book: no payment, no discount, no sync, no
// second void. Reading is always allowed. Every mutating service call starts
// here, so the rule is stated once rather than repeated per endpoint.
function isImmutable(status) {
  return status === INVOICE_STATUSES.PAID || status === INVOICE_STATUSES.VOID;
}

// The balance alone decides unpaid/partial/paid. Void never reaches this.
function statusForBalance(total, amountPaid) {
  if (amountPaid <= 0) return INVOICE_STATUSES.UNPAID;
  return amountPaid >= total ? INVOICE_STATUSES.PAID : INVOICE_STATUSES.PARTIAL;
}

module.exports = {
  INVOICE_STATUSES,
  INVOICE_STATUS_LIST,
  LINE_TYPES,
  SOURCE_TYPES,
  SOURCE_TYPE_LIST,
  PAYMENT_METHODS,
  BILLING_LIMITS,
  COUNTERS,
  isImmutable,
  statusForBalance,
};
