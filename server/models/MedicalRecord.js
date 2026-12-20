const mongoose = require("mongoose");
const {
  RECORD_STATUSES,
  RECORD_STATUS_LIST,
  LIMITS,
} = require("../constants/medicalRecord");
const { DATE_PATTERN } = require("../constants/appointment");

const vitalsSchema = new mongoose.Schema(
  {
    bloodPressure: { type: String, trim: true, maxlength: 20, default: "" },
    pulse: { type: Number, min: 0, max: 400 },
    temperature: { type: Number, min: 20, max: 50 },
    weight: { type: Number, min: 0, max: 500 },
    height: { type: Number, min: 0, max: 300 },
    spo2: { type: Number, min: 0, max: 100 },
  },
  { _id: false }
);

const prescriptionSchema = new mongoose.Schema(
  {
    medicineName: {
      type: String,
      required: [true, "Medicine name is required"],
      trim: true,
      maxlength: LIMITS.SHORT_TEXT,
    },
    dose: { type: String, trim: true, maxlength: LIMITS.SHORT_TEXT, default: "" },
    frequency: { type: String, trim: true, maxlength: LIMITS.SHORT_TEXT, default: "" },
    durationDays: { type: Number, min: 1, max: LIMITS.MAX_DURATION_DAYS },
    instructions: { type: String, trim: true, maxlength: LIMITS.NOTE, default: "" },
    // Filled in Phase 5, when the medicine catalogue exists. Until then a
    // prescription line is free text and cannot be dispensed.
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", default: null },
    dispensed: { type: Boolean, default: false },
  },
  { _id: true }
);

const addendumSchema = new mongoose.Schema(
  {
    note: {
      type: String,
      required: [true, "Addendum note is required"],
      trim: true,
      maxlength: LIMITS.NOTE,
    },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const medicalRecordSchema = new mongoose.Schema(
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
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: [true, "Appointment is required"],
    },
    status: {
      type: String,
      enum: RECORD_STATUS_LIST,
      default: RECORD_STATUSES.DRAFT,
    },
    // Copied from the appointment, same "YYYY-MM-DD" string form, so a visit
    // cannot be filed under a different calendar day than it happened.
    visitDate: {
      type: String,
      required: [true, "Visit date is required"],
      match: [DATE_PATTERN, "Visit date must be YYYY-MM-DD"],
    },
    chiefComplaint: { type: String, trim: true, maxlength: LIMITS.LONG_TEXT, default: "" },
    vitals: { type: vitalsSchema, default: () => ({}) },
    diagnosis: { type: String, trim: true, maxlength: LIMITS.LONG_TEXT, default: "" },
    clinicalNotes: { type: String, trim: true, maxlength: LIMITS.LONG_TEXT, default: "" },
    treatmentPlan: { type: String, trim: true, maxlength: LIMITS.LONG_TEXT, default: "" },
    followUpDate: {
      type: String,
      match: [DATE_PATTERN, "Follow-up date must be YYYY-MM-DD"],
      default: null,
    },
    prescriptions: {
      type: [prescriptionSchema],
      default: [],
      validate: {
        validator: (lines) => lines.length <= LIMITS.MAX_PRESCRIPTIONS,
        message: `A record cannot hold more than ${LIMITS.MAX_PRESCRIPTIONS} prescription lines`,
      },
    },
    // Append-only. A finalised record is never edited; corrections are added.
    addenda: { type: [addendumSchema], default: [] },
    finalizedAt: { type: Date, default: null },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Creator is required"],
    },
  },
  { timestamps: true }
);

// One record per appointment. Plain unique rather than partial: every record
// has exactly one appointment and records are never soft-deleted.
medicalRecordSchema.index({ appointment: 1 }, { unique: true });

// The patient history timeline, newest first.
medicalRecordSchema.index({ patient: 1, visitDate: -1 });

medicalRecordSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("MedicalRecord", medicalRecordSchema);
