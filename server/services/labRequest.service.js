const LabRequest = require("../models/LabRequest");
const LabTest = require("../models/LabTest");
const MedicalRecord = require("../models/MedicalRecord");
const ApiError = require("../utils/ApiError");
const { parsePagination, paginatedResult } = require("../utils/pagination");
const { doctorProfileFor } = require("./appointment.service");
const { isValidCalendarDate } = require("../utils/datetime");
const { ROLES } = require("../constants/roles");
const { RECORD_STATUSES } = require("../constants/medicalRecord");
const {
  LAB_STATUSES,
  LAB_STATUS_LIST,
  PRIORITIES,
  LAB_LIMITS,
  canTransitionLab,
} = require("../constants/lab");

// Two populate sets, not one filtered on the way out. The lab path never
// fetches the medical record at all, so no clinical content exists on the
// object to leak through a forgotten delete.
const CLINICAL_POPULATE = [
  { path: "patient", select: "patientId firstName lastName dob gender phone" },
  { path: "doctor", select: "user specialization", populate: { path: "user", select: "name" } },
  { path: "test", select: "name code price sampleType referenceRange" },
  { path: "collectedBy", select: "name" },
  { path: "resultedBy", select: "name" },
];

const LAB_POPULATE = [
  { path: "patient", select: "patientId firstName lastName dob gender" },
  { path: "test", select: "name code sampleType referenceRange" },
  { path: "collectedBy", select: "name" },
  { path: "resultedBy", select: "name" },
];

function ageFrom(dob) {
  if (!dob) return null;
  return Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
}

// What lab staff are allowed to see. Built by listing fields explicitly rather
// than by removing them: a field added to the model later cannot appear here
// by accident.
function toLabView(request) {
  const r = request.toObject ? request.toObject() : request;
  return {
    _id: r._id,
    patient: r.patient && {
      _id: r.patient._id,
      patientId: r.patient.patientId,
      firstName: r.patient.firstName,
      lastName: r.patient.lastName,
      gender: r.patient.gender,
      age: ageFrom(r.patient.dob),
    },
    test: r.test,
    priority: r.priority,
    clinicalNote: r.clinicalNote,
    status: r.status,
    collectedBy: r.collectedBy,
    collectedAt: r.collectedAt,
    resultValue: r.resultValue,
    resultUnit: r.resultUnit,
    resultNotes: r.resultNotes,
    flag: r.flag,
    resultedBy: r.resultedBy,
    resultedAt: r.resultedAt,
    createdAt: r.createdAt,
  };
}

function isLab(user) {
  return user.role === ROLES.LAB;
}

function viewFor(user, request) {
  return isLab(user) ? toLabView(request) : request;
}

async function scopeFor(user) {
  if (user.role !== ROLES.DOCTOR) return null;
  const profile = await doctorProfileFor(user);
  return profile._id;
}

async function list(query = {}, user) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.status) {
    if (!LAB_STATUS_LIST.includes(query.status)) throw ApiError.badRequest("Unknown status");
    filter.status = query.status;
  }

  if (query.priority) {
    if (!PRIORITIES.includes(query.priority)) throw ApiError.badRequest("Unknown priority");
    filter.priority = query.priority;
  }

  if (query.patient) filter.patient = query.patient;

  if (query.date) {
    if (!isValidCalendarDate(query.date)) {
      throw ApiError.badRequest("Date must be a valid YYYY-MM-DD date");
    }
    const start = new Date(`${query.date}T00:00:00.000Z`);
    const end = new Date(`${query.date}T23:59:59.999Z`);
    filter.createdAt = { $gte: start, $lte: end };
  }

  // A doctor sees their own orders only. Overwritten, never merged.
  const scoped = await scopeFor(user);
  if (scoped) filter.doctor = scoped;

  const populate = isLab(user) ? LAB_POPULATE : CLINICAL_POPULATE;

  const [items, total] = await Promise.all([
    LabRequest.find(filter)
      .populate(populate)
      // Urgent first, then oldest, which is the order a bench works in.
      .sort({ priority: -1, createdAt: 1 })
      .skip(skip)
      .limit(limit),
    LabRequest.countDocuments(filter),
  ]);

  return paginatedResult({
    items: items.map((item) => viewFor(user, item)),
    total,
    page,
    limit,
  });
}

async function getById(id, user) {
  const populate = isLab(user) ? LAB_POPULATE : CLINICAL_POPULATE;
  const request = await LabRequest.findById(id).populate(populate);
  if (!request) throw ApiError.notFound("Lab request not found");

  const scoped = await scopeFor(user);
  if (scoped && String(request.doctor?._id ?? request.doctor) !== String(scoped)) {
    throw ApiError.notFound("Lab request not found");
  }

  return viewFor(user, request);
}

async function listForRecord(recordId, user) {
  const scoped = await scopeFor(user);
  const filter = { medicalRecord: recordId };
  if (scoped) filter.doctor = scoped;

  const items = await LabRequest.find(filter).populate(CLINICAL_POPULATE).sort({ createdAt: 1 });
  return items;
}

// One or many tests against a single record, in one call.
async function createForRecord(body, user) {
  const { medicalRecord, tests, priority = "routine", clinicalNote = "" } = body;

  if (!Array.isArray(tests) || tests.length === 0) {
    throw ApiError.badRequest("Select at least one test");
  }
  if (tests.length > LAB_LIMITS.MAX_TESTS_PER_REQUEST) {
    throw ApiError.badRequest(`At most ${LAB_LIMITS.MAX_TESTS_PER_REQUEST} tests per request`);
  }

  const record = await MedicalRecord.findById(medicalRecord);
  if (!record) throw ApiError.badRequest("Medical record not found");

  const profile = await doctorProfileFor(user);
  if (String(record.doctor) !== String(profile._id)) {
    throw ApiError.forbidden("This record belongs to another doctor");
  }

  if (record.status !== RECORD_STATUSES.DRAFT) {
    throw ApiError.badRequest("Tests can only be ordered while the consultation is a draft");
  }

  // Price is read from the catalogue here and frozen onto the request, so a
  // later price change cannot alter what this patient is billed.
  const unique = [...new Set(tests.map(String))];
  const found = await LabTest.find({ _id: { $in: unique } });

  if (found.length !== unique.length) throw ApiError.badRequest("One or more tests were not found");

  const inactive = found.filter((t) => !t.active);
  if (inactive.length) {
    throw ApiError.badRequest(`Test is no longer offered: ${inactive.map((t) => t.name).join(", ")}`);
  }

  const created = await LabRequest.insertMany(
    found.map((test) => ({
      patient: record.patient,
      doctor: record.doctor,
      medicalRecord: record._id,
      test: test._id,
      priceAtRequest: test.price,
      priority,
      clinicalNote,
      status: LAB_STATUSES.REQUESTED,
    }))
  );

  return LabRequest.find({ _id: { $in: created.map((c) => c._id) } }).populate(CLINICAL_POPULATE);
}

async function collect(id, user) {
  const request = await LabRequest.findById(id);
  if (!request) throw ApiError.notFound("Lab request not found");

  if (!canTransitionLab(request.status, LAB_STATUSES.SAMPLE_COLLECTED)) {
    throw ApiError.badRequest(`Cannot collect a sample for a ${request.status} request`);
  }

  request.status = LAB_STATUSES.SAMPLE_COLLECTED;
  request.collectedBy = user._id;
  request.collectedAt = new Date();
  await request.save();

  return viewFor(user, await request.populate(isLab(user) ? LAB_POPULATE : CLINICAL_POPULATE));
}

async function enterResult(id, body, user) {
  const request = await LabRequest.findById(id);
  if (!request) throw ApiError.notFound("Lab request not found");

  // Results are immutable: the transition table has no edge out of resulted,
  // so a second attempt is rejected by the same rule that orders the workflow.
  if (!canTransitionLab(request.status, LAB_STATUSES.RESULTED)) {
    throw ApiError.badRequest(
      request.status === LAB_STATUSES.RESULTED
        ? "This result has already been entered and cannot be changed"
        : `Cannot enter a result for a ${request.status} request`
    );
  }

  request.resultValue = body.resultValue;
  request.resultUnit = body.resultUnit || "";
  request.resultNotes = body.resultNotes || "";
  request.flag = body.flag || "normal";
  request.status = LAB_STATUSES.RESULTED;
  request.resultedBy = user._id;
  request.resultedAt = new Date();
  await request.save();

  return viewFor(user, await request.populate(isLab(user) ? LAB_POPULATE : CLINICAL_POPULATE));
}

async function cancel(id, reason, user) {
  const request = await LabRequest.findById(id);
  if (!request) throw ApiError.notFound("Lab request not found");

  const profile = await doctorProfileFor(user);
  if (String(request.doctor) !== String(profile._id)) {
    throw ApiError.forbidden("This request belongs to another doctor");
  }

  if (!canTransitionLab(request.status, LAB_STATUSES.CANCELLED)) {
    throw ApiError.badRequest(
      `Cannot cancel a ${request.status} request. Only a request awaiting collection can be cancelled.`
    );
  }

  request.status = LAB_STATUSES.CANCELLED;
  request.cancelReason = reason || "";
  await request.save();

  return request.populate(CLINICAL_POPULATE);
}

module.exports = {
  list,
  getById,
  listForRecord,
  createForRecord,
  collect,
  enterResult,
  cancel,
  toLabView,
};
