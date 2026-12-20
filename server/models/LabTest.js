const mongoose = require("mongoose");
const { SAMPLE_TYPES, LAB_LIMITS } = require("../constants/lab");

const labTestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Test name is required"],
      trim: true,
      maxlength: LAB_LIMITS.NAME,
    },
    code: {
      type: String,
      required: [true, "Test code is required"],
      trim: true,
      uppercase: true,
      unique: true,
      maxlength: LAB_LIMITS.CODE,
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    sampleType: {
      type: String,
      enum: SAMPLE_TYPES,
      default: "blood",
    },
    // Free text rather than numeric bounds: ranges vary by age, sex and
    // method, and encoding that properly is well beyond this project.
    referenceRange: {
      type: String,
      trim: true,
      maxlength: LAB_LIMITS.SHORT_TEXT,
      default: "",
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

labTestSchema.index({ name: 1 });

labTestSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("LabTest", labTestSchema);
