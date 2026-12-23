const mongoose = require("mongoose");
const { ADMISSION_LIMITS } = require("../constants/admission");

// A bed knows its ward and whether it can be used. It deliberately does NOT
// store whether it is occupied: that is a fact about an admission, and keeping
// a second copy here would let the two disagree. Occupancy is read from the
// admissions that hold a bed, and the unique index on Admission.currentBed is
// what stops two patients sharing one.
const bedSchema = new mongoose.Schema(
  {
    ward: { type: mongoose.Schema.Types.ObjectId, ref: "Ward", required: [true, "Ward is required"] },
    label: {
      type: String,
      required: [true, "Bed label is required"],
      trim: true,
      uppercase: true,
      maxlength: ADMISSION_LIMITS.BED_LABEL,
    },
    // Broken, being cleaned, reserved for isolation: exists, but not assignable.
    outOfService: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// "G-01" is unique within its ward; ICU may have its own "01".
bedSchema.index({ ward: 1, label: 1 }, { unique: true });

bedSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Bed", bedSchema);
