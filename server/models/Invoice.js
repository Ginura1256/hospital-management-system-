const mongoose = require("mongoose");
const {
  INVOICE_STATUSES,
  INVOICE_STATUS_LIST,
  LINE_TYPES,
  SOURCE_TYPE_LIST,
  PAYMENT_METHODS,
  BILLING_LIMITS,
} = require("../constants/billing");

// Reused by every money field. Mongoose min/max alone would accept 149.995.
const cents = (label) => ({
  type: Number,
  required: [true, `${label} is required`],
  min: [0, `${label} cannot be negative`],
  max: [BILLING_LIMITS.MAX_AMOUNT, `${label} exceeds the maximum allowed`],
  validate: {
    validator: Number.isInteger,
    message: `${label} must be an integer number of cents`,
  },
});

const lineItemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: LINE_TYPES, required: true },
    // Names the service only. A description must never carry clinical text:
    // billing staff are not in the medical-records permission list.
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: BILLING_LIMITS.DESCRIPTION,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: "Quantity must be a whole number" },
    },
    unitPrice: cents("Unit price"),
    amount: cents("Amount"),
    // Where this charge came from. The pair is what makes a charge identifiable,
    // so sync can tell an already-billed item from a new one.
    sourceType: { type: String, enum: SOURCE_TYPE_LIST, required: true },
    sourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  },
  { _id: true }
);

const paymentSchema = new mongoose.Schema(
  {
    receiptNo: { type: String, required: true, trim: true },
    amount: cents("Payment amount"),
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    // Cheque number, card slip, bank reference. Free text, optional.
    reference: { type: String, trim: true, maxlength: BILLING_LIMITS.REFERENCE, default: "" },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    receivedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNo: { type: String, required: true, unique: true, trim: true },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },
    // The visit being billed. Referenced, never populated into a billing
    // response: nothing on the record is safe for billing staff to read.
    medicalRecord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MedicalRecord",
      required: true,
    },
    lineItems: {
      type: [lineItemSchema],
      default: [],
      validate: {
        validator: (items) => items.length <= BILLING_LIMITS.MAX_LINE_ITEMS,
        message: "Too many line items",
      },
    },
    discount: {
      amount: { ...cents("Discount"), required: false, default: 0 },
      reason: { type: String, trim: true, maxlength: BILLING_LIMITS.REASON, default: "" },
    },
    // All derived on the server: subtotal from the line items, total after the
    // discount, balance from what has been paid. A client never sends these.
    subtotal: { ...cents("Subtotal"), default: 0 },
    total: { ...cents("Total"), default: 0 },
    amountPaid: { ...cents("Amount paid"), default: 0 },
    balance: { ...cents("Balance"), default: 0 },
    status: {
      type: String,
      enum: INVOICE_STATUS_LIST,
      default: INVOICE_STATUSES.UNPAID,
      index: true,
    },
    payments: { type: [paymentSchema], default: [] },
    voidReason: { type: String, trim: true, maxlength: BILLING_LIMITS.REASON, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

// One invoice per visit. This is the index, not a check in the service: two
// concurrent create calls on the same record both pass a findOne and only the
// index can stop the second from being written.
invoiceSchema.index({ medicalRecord: 1 }, { unique: true });

// List filters: status plus newest first, and a patient's billing history.
invoiceSchema.index({ status: 1, createdAt: -1 });
invoiceSchema.index({ patient: 1, createdAt: -1 });

// Revenue is summed over payment dates, so the aggregation has an index to
// walk instead of every invoice ever raised.
invoiceSchema.index({ "payments.receivedAt": -1 });

invoiceSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Invoice", invoiceSchema);
