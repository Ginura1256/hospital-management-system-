const mongoose = require("mongoose");
const { TIME_PATTERN } = require("../constants/clinical");
const {
  APPOINTMENT_STATUSES,
  STATUS_LIST,
  DATE_PATTERN,
  MAX_REASON_LENGTH,
} = require("../constants/appointment");

const appointmentSchema = new mongoose.Schema(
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
    // Stored as "YYYY-MM-DD", not a Date: a Date would be read back in the
    // server's zone and could land on the wrong calendar day.
    date: {
      type: String,
      required: [true, "Date is required"],
      match: [DATE_PATTERN, "Date must be YYYY-MM-DD"],
    },
    startTime: {
      type: String,
      required: [true, "Start time is required"],
      match: [TIME_PATTERN, "Use HH:mm"],
    },
    endTime: {
      type: String,
      required: [true, "End time is required"],
      match: [TIME_PATTERN, "Use HH:mm"],
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [MAX_REASON_LENGTH, "Reason is too long"],
      default: "",
    },
    status: {
      type: String,
      enum: STATUS_LIST,
      default: APPOINTMENT_STATUSES.SCHEDULED,
    },
    cancelReason: {
      type: String,
      trim: true,
      maxlength: [MAX_REASON_LENGTH, "Cancellation reason is too long"],
      default: "",
    },
    // Slot occupancy, not soft delete. A cancelled appointment stays visible in
    // lists; this flag only controls whether it still holds its time.
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Creator is required"],
    },
  },
  { timestamps: true }
);

// The double-booking guarantee. The partial filter means only live appointments
// occupy a slot, so cancelling one frees it without deleting the record.
// partialFilterExpression supports neither $ne nor $in, which is why occupancy
// is a plain boolean rather than being derived from status at query time.
appointmentSchema.index(
  { doctor: 1, date: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

// Day views and the per-doctor list are the two common reads.
appointmentSchema.index({ date: 1, startTime: 1 });
appointmentSchema.index({ doctor: 1, date: 1 });
appointmentSchema.index({ patient: 1, date: -1 });

appointmentSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Appointment", appointmentSchema);
