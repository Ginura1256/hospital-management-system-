const mongoose = require("mongoose");

const dispensingSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },
    medicalRecord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MedicalRecord",
      required: true,
    },
    // The _id of the prescription subdocument this dispense satisfies.
    prescriptionLineId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
    },
    quantity: { type: Number, required: true, min: 1 },
    // Both copied and computed on the server. The catalogue price can change
    // afterwards; what was charged stays what was charged.
    unitPriceAtDispense: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    dispensedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    dispensedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// One dispense per prescription line. The claim step already prevents a second
// one, but this makes it impossible rather than merely unlikely.
dispensingSchema.index({ prescriptionLineId: 1 }, { unique: true });
dispensingSchema.index({ medicalRecord: 1 });
dispensingSchema.index({ patient: 1, dispensedAt: -1 });

dispensingSchema.set("toJSON", {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Dispensing", dispensingSchema);
