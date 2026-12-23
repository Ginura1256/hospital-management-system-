const mongoose = require("mongoose");
const Invoice = require("../models/Invoice");
const MedicalRecord = require("../models/MedicalRecord");
const Admission = require("../models/Admission");
const Counter = require("../models/Counter");
const { RECORD_STATUSES } = require("../constants/medicalRecord");
const {
  INVOICE_STATUSES,
  INVOICE_STATUS_LIST,
  COUNTERS,
  isImmutable,
  statusForBalance,
} = require("../constants/billing");
const { buildLines, subtotalOf, sourceKey } = require("./charge.service");

// A list filter, never a status an invoice can have.
const OPEN_STATUS = "open";
const { assertAmount } = require("../utils/money");
const { parsePagination, paginatedResult } = require("../utils/pagination");
const { isValidCalendarDate, clinicDayRange } = require("../utils/datetime");
const ApiError = require("../utils/ApiError");

// Billing never shows clinical content. The record is referenced on every
// invoice but is deliberately NOT in this populate set, so there is no
// diagnosis or note on the object to forget to strip. Phase 5 established the
// same pattern for the lab worklist.
const INVOICE_POPULATE = [
  { path: "patient", select: "patientId firstName lastName phone" },
  { path: "createdBy", select: "name username" },
  { path: "payments.receivedBy", select: "name username" },
];

// The record is loaded with its doctor only when a charge is being built. It
// never reaches a response.
const RECORD_POPULATE = [
  { path: "doctor", select: "consultationFee user", populate: { path: "user", select: "name" } },
  { path: "patient", select: "_id" },
];

function pad(seq) {
  return String(seq).padStart(4, "0");
}

async function nextInvoiceNo() {
  return `INV-${pad(await Counter.next(COUNTERS.INVOICE))}`;
}

async function nextReceiptNo() {
  return `RC-${pad(await Counter.next(COUNTERS.RECEIPT))}`;
}

async function loadOrFail(id) {
  const invoice = await Invoice.findById(id).populate(INVOICE_POPULATE);
  if (!invoice) throw ApiError.notFound("Invoice not found");
  return invoice;
}

// Every mutating path begins here. Stating the rule once is what keeps "paid
// and void invoices are immutable except for reading" true of all of them.
function assertMutable(invoice, action) {
  if (isImmutable(invoice.status)) {
    throw ApiError.badRequest(`A ${invoice.status} invoice cannot be ${action}`);
  }
}

function recalculate(invoice) {
  invoice.subtotal = subtotalOf(invoice.lineItems);

  // A discount set earlier must not survive into a larger-than-subtotal state
  // if lines were removed; clamping keeps total >= 0 without silent negatives.
  const discount = Math.min(invoice.discount?.amount || 0, invoice.subtotal);
  invoice.discount.amount = discount;

  invoice.total = invoice.subtotal - discount;
  invoice.balance = invoice.total - invoice.amountPaid;
  invoice.status = statusForBalance(invoice.total, invoice.amountPaid);

  return invoice;
}

async function create({ medicalRecord }, user) {
  const record = await MedicalRecord.findById(medicalRecord).populate(RECORD_POPULATE);
  if (!record) throw ApiError.notFound("Medical record not found");

  // Billing a draft would charge for a visit the doctor has not finished.
  if (record.status !== RECORD_STATUSES.FINAL) {
    throw ApiError.badRequest("An invoice can only be raised for a finalized visit");
  }

  // Bed charges are billed at discharge. Invoicing an admitted patient's
  // visit now would let it be paid and closed before the bed nights exist,
  // and a closed invoice cannot take them afterwards.
  const active = await Admission.findOne({ medicalRecord: record._id, isActive: true }).select("admissionNo status");
  if (active) {
    throw ApiError.badRequest(
      `This patient is still admitted (${active.admissionNo}, ${active.status.replace("_", " ")}). Bill the visit after discharge.`
    );
  }

  const lineItems = await buildLines(record);
  const invoiceNo = await nextInvoiceNo();

  const invoice = new Invoice({
    invoiceNo,
    patient: record.patient?._id || record.patient,
    medicalRecord: record._id,
    lineItems,
    createdBy: user._id,
  });

  recalculate(invoice);

  try {
    await invoice.save();
  } catch (err) {
    // The unique index on medicalRecord is the real guard: two concurrent
    // creates both get past the lookup above, and only one can be written.
    if (err.code === 11000 && err.keyPattern?.medicalRecord) {
      throw ApiError.conflict("This visit has already been invoiced");
    }
    throw err;
  }

  return loadOrFail(invoice._id);
}

// Adds charges that appeared after the invoice was raised: a lab result that
// came back later, medicines dispensed the next morning.
async function sync(id, _user) {
  const invoice = await Invoice.findById(id);
  if (!invoice) throw ApiError.notFound("Invoice not found");
  assertMutable(invoice, "synced");

  const record = await MedicalRecord.findById(invoice.medicalRecord).populate(RECORD_POPULATE);
  if (!record) throw ApiError.notFound("Medical record not found");

  const existing = new Set(invoice.lineItems.map(sourceKey));
  const fresh = await buildLines(record, existing);

  if (fresh.length === 0) {
    return { invoice: await loadOrFail(invoice._id), added: 0 };
  }

  // The guarded push is what enforces one line per charge. A unique index
  // cannot do it: MongoDB collapses duplicate index keys within a single
  // document, so a unique multikey index on lineItems.sourceId would not stop
  // one invoice's array from holding the same sourceId twice. Requiring the
  // sourceIds to be absent in the filter does, and it is atomic.
  const updated = await Invoice.findOneAndUpdate(
    {
      _id: invoice._id,
      status: { $nin: [INVOICE_STATUSES.PAID, INVOICE_STATUSES.VOID] },
      "lineItems.sourceId": { $nin: fresh.map((line) => line.sourceId) },
    },
    { $push: { lineItems: { $each: fresh } } },
    { returnDocument: "after" }
  );

  if (!updated) {
    // Either another sync got there first or the invoice closed meanwhile.
    throw ApiError.conflict("The invoice changed while syncing; reload and try again");
  }

  recalculate(updated);
  await updated.save();

  return { invoice: await loadOrFail(updated._id), added: fresh.length };
}

async function addPayment(id, body, user) {
  const amount = assertAmount(body.amount, "Payment amount");
  if (amount <= 0) throw ApiError.badRequest("A payment must be greater than zero");

  const current = await Invoice.findById(id).select("status balance total");
  if (!current) throw ApiError.notFound("Invoice not found");
  assertMutable(current, "paid");

  if (current.total === 0) {
    throw ApiError.badRequest("This invoice has nothing to pay");
  }

  const receiptNo = await nextReceiptNo();

  // One atomic step. The filter carries the whole rule: not void, not already
  // paid, and a balance that can absorb this amount. Two cashiers taking the
  // last payment at the same moment cannot both succeed, and overpayment is
  // impossible rather than merely checked.
  const updated = await Invoice.findOneAndUpdate(
    {
      _id: id,
      status: { $nin: [INVOICE_STATUSES.PAID, INVOICE_STATUSES.VOID] },
      balance: { $gte: amount },
    },
    {
      $push: {
        payments: {
          receiptNo,
          amount,
          method: body.method,
          reference: body.reference || "",
          receivedBy: user._id,
          receivedAt: new Date(),
        },
      },
      $inc: { amountPaid: amount, balance: -amount },
    },
    { returnDocument: "after" }
  );

  if (!updated) {
    // Re-read to say which condition actually failed, rather than a generic no.
    const latest = await Invoice.findById(id).select("status balance");
    if (!latest) throw ApiError.notFound("Invoice not found");
    if (isImmutable(latest.status)) {
      throw ApiError.badRequest(`A ${latest.status} invoice cannot be paid`);
    }
    throw ApiError.badRequest(
      `Payment exceeds the outstanding balance of ${latest.balance} cents`
    );
  }

  // $inc moved the money; the status still has to follow the new balance.
  const status = statusForBalance(updated.total, updated.amountPaid);
  if (status !== updated.status) {
    await Invoice.updateOne({ _id: updated._id }, { $set: { status } });
  }

  const invoice = await loadOrFail(updated._id);
  const payment = invoice.payments[invoice.payments.length - 1];

  return { invoice, payment };
}

async function applyDiscount(id, { amount, reason }, _user) {
  const discount = assertAmount(amount, "Discount");

  const invoice = await Invoice.findById(id);
  if (!invoice) throw ApiError.notFound("Invoice not found");
  assertMutable(invoice, "discounted");

  // Once money has changed hands the arithmetic the patient already saw would
  // change underneath them. Refunds are explicitly out of scope for Phase 6.
  if (invoice.amountPaid > 0) {
    throw ApiError.badRequest("A discount cannot be applied after a payment has been taken");
  }

  if (discount > invoice.subtotal) {
    throw ApiError.badRequest("A discount cannot exceed the subtotal");
  }

  invoice.discount = { amount: discount, reason };
  recalculate(invoice);
  await invoice.save();

  return loadOrFail(invoice._id);
}

async function voidInvoice(id, { voidReason }, _user) {
  const invoice = await Invoice.findById(id);
  if (!invoice) throw ApiError.notFound("Invoice not found");

  if (invoice.status === INVOICE_STATUSES.VOID) {
    throw ApiError.badRequest("This invoice is already void");
  }

  // Voiding a settled invoice would be a refund, which Phase 6 does not do.
  if (invoice.amountPaid > 0) {
    throw ApiError.badRequest("An invoice with a payment against it cannot be voided");
  }

  invoice.status = INVOICE_STATUSES.VOID;
  invoice.voidReason = voidReason;
  // The balance is what is collectable. A void invoice collects nothing.
  invoice.balance = 0;
  await invoice.save();

  return loadOrFail(invoice._id);
}

function buildFilter(query) {
  const filter = {};

  if (query.status === OPEN_STATUS) {
    // "open" is not a stored status: it is the bills still waiting for money,
    // the same set the dashboard counts as unpaid invoices and outstanding
    // balance. Without it, a card's number and the list it opens would differ.
    filter.status = { $in: [INVOICE_STATUSES.UNPAID, INVOICE_STATUSES.PARTIAL] };
  } else if (query.status && INVOICE_STATUS_LIST.includes(query.status)) {
    filter.status = query.status;
  }

  if (query.patient && mongoose.isValidObjectId(query.patient)) {
    filter.patient = query.patient;
  }

  // Exact match on a generated number; no regex, so no escaping question.
  if (query.invoiceNo) {
    filter.invoiceNo = String(query.invoiceNo).trim().toUpperCase();
  }

  // Date range over the invoice's own creation, in whole clinic days. Both
  // bounds are inclusive of their own day: `to` uses the following midnight.
  const createdAt = {};
  if (isValidCalendarDate(query.from)) {
    createdAt.$gte = clinicDayRange(query.from).start;
  }
  if (isValidCalendarDate(query.to)) {
    createdAt.$lt = clinicDayRange(query.to).end;
  }
  if (Object.keys(createdAt).length) filter.createdAt = createdAt;

  return filter;
}

async function list(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = buildFilter(query);

  const [items, total] = await Promise.all([
    Invoice.find(filter)
      .populate(INVOICE_POPULATE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Invoice.countDocuments(filter),
  ]);

  return paginatedResult({ items, total, page, limit });
}

async function getById(id) {
  return loadOrFail(id);
}

// Final records that do not have an invoice yet: what the "create invoice"
// picker offers. Returns billing-safe fields only.
async function billableVisits() {
  const [invoiced, admitted] = await Promise.all([
    Invoice.find().distinct("medicalRecord"),
    // Visits whose patient is still in (or waiting for) a bed: billed at
    // discharge, so not offered yet.
    Admission.find({ isActive: true }).distinct("medicalRecord"),
  ]);

  const records = await MedicalRecord.find({
    status: RECORD_STATUSES.FINAL,
    _id: { $nin: [...invoiced, ...admitted] },
  })
    .select("patient doctor visitDate")
    .populate([
      { path: "patient", select: "patientId firstName lastName" },
      { path: "doctor", select: "user", populate: { path: "user", select: "name" } },
    ])
    .sort({ visitDate: -1 })
    .limit(50)
    .lean();

  // Named field by field. The select above is already narrow, but this is the
  // boundary a clinical field would have to cross to reach billing staff.
  return records.map((record) => ({
    _id: record._id,
    visitDate: record.visitDate,
    patient: record.patient && {
      _id: record.patient._id,
      patientId: record.patient.patientId,
      firstName: record.patient.firstName,
      lastName: record.patient.lastName,
    },
    doctorName: record.doctor?.user?.name || "",
  }));
}

module.exports = {
  create,
  list,
  getById,
  sync,
  addPayment,
  applyDiscount,
  voidInvoice,
  billableVisits,
  nextReceiptNo,
};
