const mongoose = require("mongoose");
const { GENDERS, BLOOD_GROUPS } = require("../constants/clinical");

const patientSchema = new mongoose.Schema(
  {
    patientId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },
    firstName: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
      maxlength: 60,
    },
    lastName: {
      type: String,
      required: [true, "Last name is required"],
      trim: true,
      maxlength: 60,
    },
    dob: {
      type: Date,
      required: [true, "Date of birth is required"],
      validate: {
        validator: (value) => value <= new Date(),
        message: "Date of birth cannot be in the future",
      },
    },
    gender: {
      type: String,
      required: [true, "Gender is required"],
      enum: GENDERS,
    },
    phone: {
      type: String,
      required: [true, "Phone is required"],
      trim: true,
      maxlength: 20,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 100, default: "" },
      phone: { type: String, trim: true, maxlength: 20, default: "" },
    },
    bloodGroup: {
      type: String,
      enum: [...BLOOD_GROUPS, ""],
      default: "",
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

patientSchema.index({ phone: 1 });
patientSchema.index({ lastName: 1, firstName: 1 });

patientSchema.virtual("fullName").get(function () {
  return `${this.firstName} ${this.lastName}`;
});

patientSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Patient", patientSchema);
