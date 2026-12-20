const MedicalRecord = require("../models/MedicalRecord");
const Medicine = require("../models/Medicine");
const Dispensing = require("../models/Dispensing");
const ApiError = require("../utils/ApiError");
const { parsePagination, paginatedResult } = require("../utils/pagination");
const { todayInClinic } = require("../utils/datetime");
const { RECORD_STATUSES } = require("../constants/medicalRecord");
const { PHARMACY_LIMITS } = require("../constants/pharmacy");

// What the pharmacy may see of a consultation: who, when, and what to hand
// over. Built by naming fields, not by deleting them, so diagnosis, notes,
// complaint and treatment plan can never appear here by omission.
function toPharmacyView(record) {
  const r = record.toObject ? record.toObject() : record;
  return {
    _id: r._id,
    visitDate: r.visitDate,
    patient: r.patient && {
      _id: r.patient._id,
      patientId: r.patient.patientId,
      firstName: r.patient.firstName,
      lastName: r.patient.lastName,
    },
    doctorName: r.doctor?.user?.name ?? null,
    prescriptions: (r.prescriptions || []).map((line) => ({
      _id: line._id,
      medicineName: line.medicineName,
      dose: line.dose,
      frequency: line.frequency,
      durationDays: line.durationDays,
      instructions: line.instructions,
      dispensed: line.dispensed,
      medicine: line.medicine,
    })),
  };
}

const QUEUE_POPULATE = [
  { path: "patient", select: "patientId firstName lastName" },
  { path: "doctor", select: "user", populate: { path: "user", select: "name" } },
];

// Final records holding at least one line nobody has handed over yet.
async function queue(query = {}) {
  const { page, limit, skip } = parsePagination(query);

  const filter = {
    status: RECORD_STATUSES.FINAL,
    prescriptions: { $elemMatch: { dispensed: false } },
  };

  const [items, total] = await Promise.all([
    MedicalRecord.find(filter)
      .populate(QUEUE_POPULATE)
      .sort({ visitDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    MedicalRecord.countDocuments(filter),
  ]);

  return paginatedResult({ items: items.map(toPharmacyView), total, page, limit });
}

async function getQueueItem(recordId) {
  const record = await MedicalRecord.findOne({
    _id: recordId,
    status: RECORD_STATUSES.FINAL,
  }).populate(QUEUE_POPULATE);

  if (!record) throw ApiError.notFound("No finalised record found");
  return toPharmacyView(record);
}

/**
 * Hands over one prescription line.
 *
 * Four steps, in this order, because each guards the next:
 *
 *   1. claim   Flip the line to dispensed in a single findOneAndUpdate that
 *              also requires it to be currently false. Two pharmacists
 *              clicking at once means one match and one miss, so the line
 *              cannot be handed over twice.
 *   2. deduct  Take the stock in one findOneAndUpdate whose filter demands
 *              active, unexpired and sufficient quantity. Checking those
 *              separately would leave a window where stock changes between
 *              the check and the decrement.
 *   3. revert  If the deduction matched nothing, put the claim back and
 *              explain which condition failed.
 *   4. record  Write the Dispensing row with the price read at this moment.
 *
 * MongoDB transactions are not used: they require a replica set, and the
 * development database is standalone, so the code would behave differently in
 * development and production. The revert covers a failed deduction, which is
 * the case that actually happens. It does NOT cover the process dying between
 * steps 1 and 4 -- that would leave a line marked dispensed with no stock
 * movement and no Dispensing row. Recovering those is left as future work:
 * they are findable with a lookup for claimed lines having no Dispensing.
 */
async function dispense(body, user) {
  const { medicalRecord, prescriptionLineId, medicine: medicineId } = body;
  const quantity = Number(body.quantity);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw ApiError.badRequest("Quantity must be a whole number greater than zero");
  }
  if (quantity > PHARMACY_LIMITS.MAX_DISPENSE_QUANTITY) {
    throw ApiError.badRequest("Quantity is too large");
  }

  const today = todayInClinic();

  // Read first, only to produce a useful message. The guarantees come from
  // the two atomic updates below, not from this.
  const medicine = await Medicine.findById(medicineId);
  if (!medicine) throw ApiError.badRequest("Medicine not found");

  // --- 1. claim the line -------------------------------------------------
  // The filter reaches exactly one array element of one final record, and the
  // update touches only that element's dispensed and medicine fields. This is
  // the sole path in the system permitted to write to a finalised record.
  const claimed = await MedicalRecord.findOneAndUpdate(
    {
      _id: medicalRecord,
      status: RECORD_STATUSES.FINAL,
      prescriptions: { $elemMatch: { _id: prescriptionLineId, dispensed: false } },
    },
    {
      $set: {
        "prescriptions.$[line].dispensed": true,
        "prescriptions.$[line].medicine": medicineId,
      },
    },
    {
      arrayFilters: [{ "line._id": prescriptionLineId, "line.dispensed": false }],
      returnDocument: "after",
    }
  );

  if (!claimed) {
    throw ApiError.conflict(
      "That prescription line has already been dispensed, or the record is not finalised"
    );
  }

  const releaseClaim = () =>
    MedicalRecord.updateOne(
      { _id: medicalRecord },
      {
        $set: {
          "prescriptions.$[line].dispensed": false,
          "prescriptions.$[line].medicine": null,
        },
      },
      { arrayFilters: [{ "line._id": prescriptionLineId }] }
    );

  // --- 2. deduct the stock ----------------------------------------------
  let deducted;
  try {
    deducted = await Medicine.findOneAndUpdate(
      {
        _id: medicineId,
        active: true,
        quantity: { $gte: quantity },
        expiryDate: { $gt: today },
      },
      { $inc: { quantity: -quantity } },
      { returnDocument: "after" }
    );
  } catch (err) {
    await releaseClaim();
    throw err;
  }

  // --- 3. revert on failure ---------------------------------------------
  if (!deducted) {
    await releaseClaim();

    if (!medicine.active) throw ApiError.badRequest(`${medicine.name} is no longer in use`);
    if (medicine.expiryDate <= today) {
      throw ApiError.badRequest(`${medicine.name} expired on ${medicine.expiryDate} and cannot be dispensed`);
    }
    throw ApiError.badRequest(
      `Insufficient stock for ${medicine.name}: ${medicine.quantity} remaining, ${quantity} requested`
    );
  }

  // --- 4. write the dispensing record -----------------------------------
  // Price and total are computed here, never accepted from the client.
  try {
    const dispensing = await Dispensing.create({
      patient: claimed.patient,
      medicalRecord: claimed._id,
      prescriptionLineId,
      medicine: medicineId,
      quantity,
      unitPriceAtDispense: deducted.unitPrice,
      totalPrice: Number((deducted.unitPrice * quantity).toFixed(2)),
      dispensedBy: user._id,
      dispensedAt: new Date(),
    });

    return {
      dispensing: await dispensing.populate([
        { path: "medicine", select: "name form strength unitPrice quantity expiryDate" },
        { path: "dispensedBy", select: "name" },
      ]),
      remainingStock: deducted.quantity,
    };
  } catch (err) {
    // Put both the stock and the claim back, so a failure here leaves no trace.
    await Medicine.updateOne({ _id: medicineId }, { $inc: { quantity } });
    await releaseClaim();
    throw err;
  }
}

async function listDispensings(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.patient) filter.patient = query.patient;
  if (query.medicalRecord) filter.medicalRecord = query.medicalRecord;

  const [items, total] = await Promise.all([
    Dispensing.find(filter)
      .populate([
        { path: "medicine", select: "name form strength" },
        { path: "patient", select: "patientId firstName lastName" },
        { path: "dispensedBy", select: "name" },
      ])
      .sort({ dispensedAt: -1 })
      .skip(skip)
      .limit(limit),
    Dispensing.countDocuments(filter),
  ]);

  return paginatedResult({ items, total, page, limit });
}

module.exports = { queue, getQueueItem, dispense, listDispensings, toPharmacyView };
