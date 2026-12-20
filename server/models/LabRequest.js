const mongoose = require("mongoose");
const {
  LAB_STATUSES,
  LAB_STATUS_LIST,
  PRIORITIES,
  RESULT_FLAGS,
  LAB_LIMITS,
} = require("../constants/lab");

const labRequestSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: [true, "Patient is required"],
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: [true, "Doctor is required"],
    },
    medicalRecord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MedicalRecord",
      required: [true, "Medical record is required"],
    },
    test: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LabTest",
      required: [true, "Test is required"],
    },
    // Copied at request time. The catalogue price can change later; what the
    // patient is billed in Phase 6 is what was quoted when it was ordered.
    priceAtRequest: {
      type: Number,
      required: [true, "Price at request is required"],
      min: [0, "Price cannot be negative"],
    },
    priority: { type: String, enum: PRIORITIES, default: "routine" },
    // Why the doctor ordered it. Safe for lab staff to read, unlike anything
    // from the medical record itself.
    clinicalNote: {
      type: String,
      trim: true,
      maxlength: LAB_LIMITS.NOTE,
      default: "",
    },
    status: {
      type: String,
      enum: LAB_STATUS_LIST,
      default: LAB_STATUSES.REQUESTED,
    },
    collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    collectedAt: { type: Date, default: null },
    resultValue: { type: String, trim: true, maxlength: LAB_LIMITS.SHORT_TEXT, default: "" },
    resultUnit: { type: String, trim: true, maxlength: 40, default: "" },
    resultNotes: { type: String, trim: true, maxlength: LAB_LIMITS.NOTE, default: "" },
    flag: { type: String, enum: [...RESULT_FLAGS, ""], default: "" },
    resultedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    resultedAt: { type: Date, default: null },
    cancelReason: { type: String, trim: true, maxlength: LAB_LIMITS.NOTE, default: "" },
  },
  { timestamps: true }
);

// The lab worklist is filtered by status and sorted urgent-first.
labRequestSchema.index({ status: 1, priority: 1, createdAt: 1 });
labRequestSchema.index({ patient: 1, createdAt: -1 });
labRequestSchema.index({ medicalRecord: 1 });

labRequestSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("LabRequest", labRequestSchema);
