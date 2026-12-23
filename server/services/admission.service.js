const mongoose = require("mongoose");
const Admission = require("../models/Admission");
const MedicalRecord = require("../models/MedicalRecord");
const Ward = require("../models/Ward");
const Bed = require("../models/Bed");
const Counter = require("../models/Counter");
const { RECORD_STATUSES } = require("../constants/medicalRecord");
const {
  ADMISSION_STATUSES: S,
  ADMISSION_STATUS_LIST,
  WARD_TYPES,
  COUNTER_KEY,
  canTransitionAdmission,
} = require("../constants/admission");
const { doctorProfileFor } = require("./appointment.service");
const { parsePagination, paginatedResult } = require("../utils/pagination");
const { clinicMidnightsBetween } = require("../utils/datetime");
const ApiError = require("../utils/ApiError");

// Everything an admission response carries. Patient identity, doctor name,
// ward and bed: what the front desk and the ward need to place a patient.
// The medical record is referenced by id and never populated, so no
// diagnosis or note can reach this response.
const POPULATE = [
  { path: "patient", select: "patientId firstName lastName gender" },
  { path: "doctor", select: "user", populate: { path: "user", select: "name" } },
  { path: "currentWard", select: "name type" },
  { path: "currentBed", select: "label" },
  { path: "requestedBy", select: "name" },
  { path: "admittedBy", select: "name" },
  { path: "dischargeOrderedBy", select: "name" },
  { path: "dischargedBy", select: "name" },
  { path: "cancelledBy", select: "name" },
];

async function loadOrFail(id) {
  const admission = await Admission.findById(id).populate(POPULATE);
  if (!admission) throw ApiError.notFound("Admission not found");
  return admission;
}

function assertTransition(admission, to) {
  if (!canTransitionAdmission(admission.status, to)) {
    throw ApiError.badRequest(`A ${admission.status.replace("_", " ")} admission cannot be ${to.replace("_", " ")}`);
  }
}

// The duplicate-key errors the unique indexes raise, turned into sentences.
function explainDuplicate(err) {
  const index = err.keyPattern || {};
  if (index.currentBed) return ApiError.conflict("That bed has just been taken. Choose another.");
  if (index.patient) return ApiError.conflict("This patient already has an active admission");
  if (index.medicalRecord) return ApiError.conflict("This visit already has an active admission request");
  return null;
}

// A bed that can take a patient now: exists, active, in service, in an
// active ward, and not already held. The last part is checked again by the
// unique index at write time; this read only gives a clear message.
async function assignableBed(bedId) {
  const bed = await Bed.findOne({ _id: bedId, active: true }).populate("ward");
  if (!bed || !bed.ward || !bed.ward.active) throw ApiError.badRequest("Bed not found or not in use");
  if (bed.outOfService) throw ApiError.badRequest(`Bed ${bed.label} is out of service`);
  const taken = await Admission.exists({ currentBed: bed._id, holdsBed: true });
  if (taken) throw ApiError.conflict(`Bed ${bed.label} is occupied`);
  return bed;
}

function newStay(bed, at) {
  return {
    _id: new mongoose.Types.ObjectId(),
    ward: bed.ward._id,
    bed: bed._id,
    wardName: bed.ward.name,
    bedLabel: bed.label,
    // The rate is frozen here: a later change to the ward does not reach a
    // stay that has already begun.
    ratePerNight: bed.ward.dailyRate,
    from: at,
    to: null,
  };
}

// The open stay, closed at `at`. Same _id, so its identity (and therefore its
// charge) does not change when it moves into the history.
function closed(stay, at) {
  const plain = typeof stay.toObject === "function" ? stay.toObject() : { ...stay };
  return { ...plain, to: at };
}

// --------------------------------------------------------------- lifecycle

async function request(body, user) {
  const record = await MedicalRecord.findById(body.medicalRecord);
  if (!record) throw ApiError.badRequest("Medical record not found");

  const profile = await doctorProfileFor(user);
  if (String(record.doctor) !== String(profile._id)) {
    throw ApiError.forbidden("This record belongs to another doctor");
  }

  // Same rule as ordering a lab test: decided during the consultation. It is
  // also what keeps billing whole: the visit cannot have been invoiced yet,
  // and while the admission is active it cannot be.
  if (record.status !== RECORD_STATUSES.DRAFT) {
    throw ApiError.badRequest("Admission can only be requested while the consultation is a draft");
  }

  const seq = await Counter.next(COUNTER_KEY);

  try {
    const admission = await Admission.create({
      admissionNo: `ADM-${String(seq).padStart(4, "0")}`,
      patient: record.patient,
      medicalRecord: record._id,
      doctor: record.doctor,
      wardType: WARD_TYPES.includes(body.wardType) ? body.wardType : "",
      urgency: body.urgency === "urgent" ? "urgent" : "routine",
      status: S.REQUESTED,
      isActive: true,
      holdsBed: false,
      requestedBy: user._id,
      requestedAt: new Date(),
    });
    return loadOrFail(admission._id);
  } catch (err) {
    throw (err.code === 11000 && explainDuplicate(err)) || err;
  }
}

async function admit(id, { bed: bedId }, user) {
  const admission = await Admission.findById(id);
  if (!admission) throw ApiError.notFound("Admission not found");
  assertTransition(admission, S.ADMITTED);

  const bed = await assignableBed(bedId);
  const now = new Date();
  const stay = newStay(bed, now);

  try {
    // Conditional on the status the check above saw, so two desks admitting
    // the same request cannot both succeed; the unique index on currentBed
    // stops two requests landing in the same bed.
    const updated = await Admission.findOneAndUpdate(
      { _id: id, status: S.REQUESTED },
      {
        $set: {
          status: S.ADMITTED,
          isActive: true,
          holdsBed: true,
          currentStay: stay,
          currentBed: bed._id,
          currentWard: bed.ward._id,
          admittedBy: user._id,
          admittedAt: now,
        },
      },
      { returnDocument: "after" }
    );
    if (!updated) throw ApiError.conflict("This request has just been admitted or cancelled by someone else");
    return loadOrFail(id);
  } catch (err) {
    throw (err.code === 11000 && explainDuplicate(err)) || err;
  }
}

async function transfer(id, { bed: bedId }, _user) {
  const admission = await Admission.findById(id);
  if (!admission) throw ApiError.notFound("Admission not found");
  if (!admission.holdsBed || !admission.currentStay) {
    throw ApiError.badRequest("Only a patient who is in a bed can be transferred");
  }
  if (String(admission.currentBed) === String(bedId)) {
    throw ApiError.badRequest("The patient is already in that bed");
  }

  const bed = await assignableBed(bedId);
  const now = new Date();

  try {
    // One update closes the old stay and opens the new one. The filter pins
    // the stay this transfer is closing, so two transfers at once cannot both
    // close it; the unique index guards the target bed.
    const updated = await Admission.findOneAndUpdate(
      { _id: id, holdsBed: true, "currentStay._id": admission.currentStay._id },
      {
        $push: { stays: closed(admission.currentStay, now) },
        $set: {
          currentStay: newStay(bed, now),
          currentBed: bed._id,
          currentWard: bed.ward._id,
        },
      },
      { returnDocument: "after" }
    );
    if (!updated) throw ApiError.conflict("This patient has just been moved or discharged by someone else");
    return loadOrFail(id);
  } catch (err) {
    throw (err.code === 11000 && explainDuplicate(err)) || err;
  }
}

async function orderDischarge(id, user) {
  const admission = await Admission.findById(id);
  if (!admission) throw ApiError.notFound("Admission not found");

  // The responsible doctor decides; another doctor cannot send a colleague's
  // patient home.
  const profile = await doctorProfileFor(user);
  if (String(admission.doctor) !== String(profile._id)) {
    throw ApiError.forbidden("Only the responsible doctor can order this discharge");
  }
  assertTransition(admission, S.DISCHARGE_ORDERED);

  const updated = await Admission.findOneAndUpdate(
    { _id: id, status: S.ADMITTED },
    { $set: { status: S.DISCHARGE_ORDERED, dischargeOrderedBy: user._id, dischargeOrderedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!updated) throw ApiError.conflict("This admission has just changed; reload and try again");
  return loadOrFail(id);
}

async function discharge(id, user) {
  const admission = await Admission.findById(id);
  if (!admission) throw ApiError.notFound("Admission not found");
  assertTransition(admission, S.DISCHARGED);
  if (!admission.currentStay) throw ApiError.badRequest("This admission has no open stay to close");

  const now = new Date();
  const updated = await Admission.findOneAndUpdate(
    { _id: id, status: S.DISCHARGE_ORDERED, "currentStay._id": admission.currentStay._id },
    {
      $push: { stays: closed(admission.currentStay, now) },
      // Clearing holdsBed is what frees the bed: the unique index only
      // counts admissions that hold one.
      $set: {
        status: S.DISCHARGED,
        isActive: false,
        holdsBed: false,
        currentStay: null,
        currentBed: null,
        currentWard: null,
        dischargedBy: user._id,
        dischargedAt: now,
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw ApiError.conflict("This admission has just changed; reload and try again");
  return loadOrFail(id);
}

async function cancel(id, { cancelReason }, user) {
  const admission = await Admission.findById(id);
  if (!admission) throw ApiError.notFound("Admission not found");

  // A doctor may withdraw only their own request; the desk any.
  if (user.role === "doctor") {
    const profile = await doctorProfileFor(user);
    if (String(admission.doctor) !== String(profile._id)) {
      throw ApiError.forbidden("This admission request belongs to another doctor");
    }
  }
  assertTransition(admission, S.CANCELLED);

  const updated = await Admission.findOneAndUpdate(
    { _id: id, status: S.REQUESTED },
    {
      $set: {
        status: S.CANCELLED,
        isActive: false,
        cancelledBy: user._id,
        cancelledAt: new Date(),
        cancelReason: cancelReason || "",
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw ApiError.conflict("This request has just been admitted or cancelled by someone else");
  return loadOrFail(id);
}

// ---------------------------------------------------------------- reading

function buildFilter(query) {
  const filter = {};
  if (query.status) {
    if (!ADMISSION_STATUS_LIST.includes(query.status)) throw ApiError.badRequest("Unknown status");
    filter.status = query.status;
  }
  if (query.patient && mongoose.isValidObjectId(query.patient)) filter.patient = query.patient;
  if (query.medicalRecord && mongoose.isValidObjectId(query.medicalRecord)) filter.medicalRecord = query.medicalRecord;
  if (query.ward && mongoose.isValidObjectId(query.ward)) filter.currentWard = query.ward;
  if (query.doctor && mongoose.isValidObjectId(query.doctor)) filter.doctor = query.doctor;
  return filter;
}

async function list(query, user) {
  const { page, limit, skip } = parsePagination(query);
  const filter = buildFilter(query);

  // "mine" is a convenience for a doctor's own inpatients, not a restriction:
  // doctors read every admission, which holds nothing clinical.
  if (query.mine === "true" && user.role === "doctor") {
    filter.doctor = (await doctorProfileFor(user))._id;
  }

  const [items, total] = await Promise.all([
    Admission.find(filter)
      .populate(POPULATE)
      // Urgent first, then whoever has waited longest.
      .sort({ urgency: -1, requestedAt: 1 })
      .skip(skip)
      .limit(limit),
    Admission.countDocuments(filter),
  ]);

  return paginatedResult({ items, total, page, limit });
}

// Every active ward with its beds and who is in each. Built from two queries
// and joined here, so a bed's occupancy always comes from the admission that
// holds it and is never stored twice.
async function bedBoard() {
  const [wards, beds, holding] = await Promise.all([
    Ward.find({ active: true }).sort({ name: 1 }).lean(),
    Bed.find({ active: true }).sort({ label: 1 }).lean(),
    Admission.find({ holdsBed: true })
      .select("admissionNo patient currentBed status currentStay.from doctor")
      .populate([
        { path: "patient", select: "patientId firstName lastName gender" },
        { path: "doctor", select: "user", populate: { path: "user", select: "name" } },
      ])
      .lean(),
  ]);

  const byBed = new Map(holding.map((a) => [String(a.currentBed), a]));

  return wards.map((ward) => {
    const wardBeds = beds
      .filter((b) => String(b.ward) === String(ward._id))
      .map((b) => {
        const a = byBed.get(String(b._id));
        return {
          _id: b._id,
          label: b.label,
          outOfService: b.outOfService,
          occupant: a
            ? {
                admissionId: a._id,
                admissionNo: a.admissionNo,
                status: a.status,
                since: a.currentStay?.from || null,
                doctorName: a.doctor?.user?.name || "",
                patient: a.patient && {
                  _id: a.patient._id,
                  patientId: a.patient.patientId,
                  firstName: a.patient.firstName,
                  lastName: a.patient.lastName,
                  gender: a.patient.gender,
                },
              }
            : null,
        };
      });

    const occupied = wardBeds.filter((b) => b.occupant).length;
    const outOfService = wardBeds.filter((b) => !b.occupant && b.outOfService).length;

    return {
      _id: ward._id,
      name: ward.name,
      type: ward.type,
      dailyRate: ward.dailyRate,
      totals: { beds: wardBeds.length, occupied, outOfService, free: wardBeds.length - occupied - outOfService },
      beds: wardBeds,
    };
  });
}

// ---------------------------------------------------------------- billing

// Bed nights for each closed stay, by the midnight census: a night is charged
// to the bed the patient was in at midnight. A stay with no midnight in it (a
// morning transfer) costs nothing. An admission with no midnight at all (in
// and out the same day) is charged one night, to its last stay, as the
// minimum day-case charge.
function nightsByStay(admission) {
  const stays = admission.stays || [];
  const nights = stays.map((s) => clinicMidnightsBetween(new Date(s.from), new Date(s.to)));
  if (stays.length && nights.every((n) => n === 0)) nights[nights.length - 1] = 1;
  return stays.map((stay, i) => ({ stay, nights: nights[i] }));
}

module.exports = {
  request,
  admit,
  transfer,
  orderDischarge,
  discharge,
  cancel,
  list,
  getById: loadOrFail,
  bedBoard,
  nightsByStay,
};
