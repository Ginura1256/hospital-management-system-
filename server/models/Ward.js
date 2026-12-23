const mongoose = require("mongoose");
const { WARD_TYPES, ADMISSION_LIMITS } = require("../constants/admission");

const wardSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Ward name is required"],
      trim: true,
      maxlength: ADMISSION_LIMITS.WARD_NAME,
    },
    type: { type: String, enum: WARD_TYPES, default: "general" },
    // Optional: a general ward serves every specialty.
    department: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
    // Rupees per night, like every other catalogue price (doctor fees, lab
    // tests, medicines). Converted to cents only where a bill is built, and
    // copied onto each stay at admission so a later change does not rewrite
    // what a patient already owes.
    dailyRate: {
      type: Number,
      required: [true, "Nightly rate is required"],
      min: [0, "Nightly rate cannot be negative"],
      max: [ADMISSION_LIMITS.MAX_DAILY_RATE, "Nightly rate is too large"],
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Ward names are how staff talk about wards; two "Ward A"s would be confusion.
wardSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

wardSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Ward", wardSchema);
