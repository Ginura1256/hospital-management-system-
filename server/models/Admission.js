const mongoose = require("mongoose");
const {
  ADMISSION_STATUSES,
  ADMISSION_STATUS_LIST,
  WARD_TYPES,
  ADMISSION_LIMITS,
} = require("../constants/admission");

// One stretch of time in one bed. Ward name, bed label and rate are copied in
// when the stay starts, so the bill and the history still read correctly after
// a ward is renamed, a bed relabelled or a rate changed.
const staySchema = new mongoose.Schema(
  {
    ward: { type: mongoose.Schema.Types.ObjectId, ref: "Ward", required: true },
    bed: { type: mongoose.Schema.Types.ObjectId, ref: "Bed", required: true },
    wardName: { type: String, required: true },
    bedLabel: { type: String, required: true },
    // Rupees per night, frozen at the moment the stay began.
    ratePerNight: { type: Number, required: true, min: 0 },
    from: { type: Date, required: true },
    to: { type: Date, default: null },
  },
  // Kept: a closed stay's _id is the identity of its charge on the invoice, so
  // it can never be billed twice.
  { _id: true }
);

// No clinical text anywhere in this schema. Why the patient is admitted lives
// in the medical record; the front desk needs the bed, not the diagnosis.
const admissionSchema = new mongoose.Schema(
  {
    admissionNo: { type: String, required: true, unique: true, trim: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
    // The consultation that led here. Bed charges are billed on this visit's
    // invoice, which is why every admission must start from one.
    medicalRecord: { type: mongoose.Schema.Types.ObjectId, ref: "MedicalRecord", required: true },
    // Requesting and responsible doctor.
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true },
    // Logistics only: which kind of ward the doctor asks for, and how soon.
    wardType: { type: String, enum: [...WARD_TYPES, ""], default: "" },
    urgency: { type: String, enum: ["routine", "urgent"], default: "routine" },

    status: {
      type: String,
      enum: ADMISSION_STATUS_LIST,
      default: ADMISSION_STATUSES.REQUESTED,
    },

    // Two flags kept in step with status, because a partial index cannot say
    // "status is one of these". They are what the unique indexes below see.
    //   isActive  - requested, admitted or discharge ordered
    //   holdsBed  - admitted or discharge ordered
    isActive: { type: Boolean, default: true },
    holdsBed: { type: Boolean, default: false },

    // The open stay, kept outside `stays` on purpose: a transfer then closes
    // it ($push into stays) and opens the next ($set currentStay) in one
    // atomic update. MongoDB cannot $set an element of an array and $push to
    // the same array in a single update.
    currentStay: { type: staySchema, default: null },
    currentBed: { type: mongoose.Schema.Types.ObjectId, ref: "Bed", default: null },
    currentWard: { type: mongoose.Schema.Types.ObjectId, ref: "Ward", default: null },
    // Closed stays, oldest first. Only these are billed.
    stays: { type: [staySchema], default: [] },

    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    requestedAt: { type: Date, default: Date.now },
    admittedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    admittedAt: { type: Date, default: null },
    dischargeOrderedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    dischargeOrderedAt: { type: Date, default: null },
    dischargedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    dischargedAt: { type: Date, default: null },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, trim: true, maxlength: ADMISSION_LIMITS.REASON, default: "" },
  },
  { timestamps: true }
);

// One patient per bed. Two receptionists admitting into the same bed at the
// same moment both pass any check in code; only this index stops the second.
admissionSchema.index(
  { currentBed: 1 },
  { unique: true, partialFilterExpression: { holdsBed: true } }
);

// One active admission per patient.
admissionSchema.index(
  { patient: 1 },
  { unique: true, partialFilterExpression: { isActive: true }, name: "patient_active_unique" }
);

// One active admission per visit. A cancelled request frees the visit for a
// new one; a discharged admission's visit is final by then anyway.
admissionSchema.index(
  { medicalRecord: 1 },
  { unique: true, partialFilterExpression: { isActive: true }, name: "record_active_unique" }
);

admissionSchema.index({ status: 1, requestedAt: 1 });
admissionSchema.index({ doctor: 1, status: 1 });
admissionSchema.index({ medicalRecord: 1, status: 1 });

admissionSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Admission", admissionSchema);
