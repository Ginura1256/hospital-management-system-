const mongoose = require("mongoose");
const { MEDICINE_FORMS, PHARMACY_LIMITS } = require("../constants/pharmacy");
const { DATE_PATTERN } = require("../constants/appointment");

const medicineSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Medicine name is required"],
      trim: true,
      maxlength: PHARMACY_LIMITS.NAME,
    },
    genericName: {
      type: String,
      trim: true,
      maxlength: PHARMACY_LIMITS.NAME,
      default: "",
    },
    form: { type: String, enum: MEDICINE_FORMS, default: "tablet" },
    strength: {
      type: String,
      trim: true,
      maxlength: PHARMACY_LIMITS.SHORT_TEXT,
      default: "",
    },
    unitPrice: {
      type: Number,
      required: [true, "Unit price is required"],
      min: [0, "Unit price cannot be negative"],
    },
    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [0, "Quantity cannot be negative"],
      max: PHARMACY_LIMITS.MAX_QUANTITY,
    },
    reorderLevel: {
      type: Number,
      default: 10,
      min: [0, "Reorder level cannot be negative"],
    },
    batchNo: {
      type: String,
      trim: true,
      maxlength: PHARMACY_LIMITS.SHORT_TEXT,
      default: "",
    },
    // Stored as "YYYY-MM-DD" like every other date in the system. A Date at
    // UTC midnight reads as the previous day in Colombo for five and a half
    // hours, which would make a medicine undispensable the evening before it
    // actually expires. String comparison is exact and still atomic inside
    // the findOneAndUpdate that guards dispensing.
    expiryDate: {
      type: String,
      required: [true, "Expiry date is required"],
      match: [DATE_PATTERN, "Expiry date must be YYYY-MM-DD"],
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// The dispense guard filters on all three of these together.
medicineSchema.index({ active: 1, expiryDate: 1 });
medicineSchema.index({ name: 1 });

medicineSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Medicine", medicineSchema);
