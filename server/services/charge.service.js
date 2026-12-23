const LabRequest = require("../models/LabRequest");
const Dispensing = require("../models/Dispensing");
const Admission = require("../models/Admission");
const { ADMISSION_STATUSES } = require("../constants/admission");
const { nightsByStay } = require("./admission.service");
const { LAB_STATUSES } = require("../constants/lab");
const { SOURCE_TYPES, BILLING_LIMITS } = require("../constants/billing");
const { toCents } = require("../utils/money");
const ApiError = require("../utils/ApiError");

// Charges are derived, never submitted. A client sends an invoice id and a
// record id; what the visit costs is read here from data the clinical phases
// already wrote. Nothing in this file trusts a request body.
//
// Every line carries sourceType + sourceId, which is what lets sync add only
// what is new: a charge whose sourceId is already on the invoice is skipped.
// The sourceId is the identity of the charge, so the same lab request or
// dispensing can never be billed twice however many times sync runs.

// Line item descriptions name the service and nothing else. A test name or a
// medicine name is already visible to billing staff through the price list;
// a diagnosis is not, and must never arrive here.
function consultationLine(record) {
  const doctor = record.doctor;
  if (!doctor) {
    throw ApiError.badRequest("The visit has no doctor, so no consultation fee can be charged");
  }

  const unitPrice = toCents(doctor.consultationFee);
  const name = doctor.user?.name ? ` (${doctor.user.name})` : "";

  return {
    type: "consultation",
    description: `Consultation${name}`,
    quantity: 1,
    unitPrice,
    amount: unitPrice,
    // The appointment, not the record: one consultation fee per visit, and the
    // appointment is the thing a visit actually is.
    sourceType: SOURCE_TYPES.APPOINTMENT,
    sourceId: record.appointment?._id || record.appointment,
  };
}

async function labLines(recordId) {
  // Cancelled requests are not charged. A sample that was never processed is
  // not a service rendered.
  const requests = await LabRequest.find({
    medicalRecord: recordId,
    status: { $ne: LAB_STATUSES.CANCELLED },
  })
    .populate({ path: "test", select: "name code" })
    .lean();

  return requests.map((request) => {
    // priceAtRequest was frozen when the doctor ordered the test, so a later
    // catalogue change does not rewrite a bill that is already out.
    const unitPrice = toCents(request.priceAtRequest);
    const label = request.test?.name || "Laboratory test";

    return {
      type: "lab",
      description: `${label}${request.test?.code ? ` [${request.test.code}]` : ""}`,
      quantity: 1,
      unitPrice,
      amount: unitPrice,
      sourceType: SOURCE_TYPES.LAB_REQUEST,
      sourceId: request._id,
    };
  });
}

async function pharmacyLines(recordId) {
  const dispensings = await Dispensing.find({ medicalRecord: recordId })
    .populate({ path: "medicine", select: "name strength form" })
    .lean();

  return dispensings.map((dispensing) => {
    const medicine = dispensing.medicine;
    const strength = medicine?.strength ? ` ${medicine.strength}` : "";

    return {
      type: "pharmacy",
      description: `${medicine?.name || "Medicine"}${strength}`,
      quantity: dispensing.quantity,
      unitPrice: toCents(dispensing.unitPriceAtDispense),
      // totalPrice was computed by the pharmacy service at dispense time. It is
      // used as the authority rather than recomputed, so the bill says exactly
      // what the pharmacy charged even if unitPrice x quantity would differ.
      amount: toCents(dispensing.totalPrice),
      sourceType: SOURCE_TYPES.DISPENSING,
      sourceId: dispensing._id,
    };
  });
}

// Bed nights, one line per closed stay, only once the patient has been
// discharged: an open stay has no end and so no number of nights yet. The
// invoice service refuses to bill a visit while its admission is active, so
// a discharged admission is the only kind that can reach here.
async function admissionLines(recordId) {
  const admissions = await Admission.find({
    medicalRecord: recordId,
    status: ADMISSION_STATUSES.DISCHARGED,
  }).lean();

  const lines = [];
  for (const admission of admissions) {
    for (const { stay, nights } of nightsByStay(admission)) {
      // A stay with no midnight in it (a morning transfer) is free; there is
      // nothing to list.
      if (nights === 0) continue;
      const unitPrice = toCents(stay.ratePerNight);
      lines.push({
        type: "admission",
        description: `${stay.wardName}, bed ${stay.bedLabel} (${nights} night${nights === 1 ? "" : "s"})`,
        quantity: nights,
        unitPrice,
        amount: unitPrice * nights,
        sourceType: SOURCE_TYPES.ADMISSION_STAY,
        sourceId: stay._id,
      });
    }
  }
  return lines;
}

// A charge is identified by its pair, not by its id alone: two collections
// could in principle hand back the same ObjectId.
function sourceKey(line) {
  return `${line.sourceType}:${String(line.sourceId)}`;
}

/**
 * Builds the chargeable lines for a visit.
 *
 * @param record       a populated MedicalRecord (doctor -> user)
 * @param existingKeys Set of sourceKey() values already on the invoice. Create
 *                     passes an empty set; sync passes what is already billed.
 */
async function buildLines(record, existingKeys = new Set()) {
  const [lab, pharmacy, admission] = await Promise.all([
    labLines(record._id),
    pharmacyLines(record._id),
    admissionLines(record._id),
  ]);

  const all = [consultationLine(record), ...lab, ...pharmacy, ...admission];
  const fresh = all.filter((line) => !existingKeys.has(sourceKey(line)));

  if (fresh.length > BILLING_LIMITS.MAX_LINE_ITEMS) {
    throw ApiError.badRequest("This visit has more chargeable items than an invoice can hold");
  }

  return fresh;
}

function subtotalOf(lineItems) {
  // Integer cents, so a plain sum is exact.
  return lineItems.reduce((sum, line) => sum + line.amount, 0);
}

module.exports = { buildLines, subtotalOf, sourceKey };
