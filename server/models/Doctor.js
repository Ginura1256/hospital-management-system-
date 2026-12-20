const mongoose = require("mongoose");
const { WEEKDAYS, TIME_PATTERN } = require("../constants/clinical");

const availabilitySchema = new mongoose.Schema(
  {
    day: { type: String, required: true, enum: WEEKDAYS },
    startTime: { type: String, required: true, match: [TIME_PATTERN, "Use HH:mm"] },
    endTime: { type: String, required: true, match: [TIME_PATTERN, "Use HH:mm"] },
  },
  { _id: false }
);

const doctorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      unique: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: [true, "Department is required"],
    },
    specialization: {
      type: String,
      required: [true, "Specialization is required"],
      trim: true,
      maxlength: 100,
    },
    consultationFee: {
      type: Number,
      required: [true, "Consultation fee is required"],
      min: [0, "Consultation fee cannot be negative"],
    },
    availability: {
      type: [availabilitySchema],
      default: [],
      // HH:mm strings compare correctly as plain strings, so no parsing needed.
      validate: {
        validator: (slots) => slots.every((s) => s.startTime < s.endTime),
        message: "Each availability slot must start before it ends",
      },
    },
    slotMinutes: {
      type: Number,
      default: 30,
      min: [5, "Slot must be at least 5 minutes"],
      max: [240, "Slot cannot exceed 240 minutes"],
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

doctorSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Doctor", doctorSchema);
