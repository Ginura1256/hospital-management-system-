const MedicalRecord = require("../models/MedicalRecord");
const Appointment = require("../models/Appointment");
const ApiError = require("../utils/ApiError");
const { pick } = require("./crudService");
const { parsePagination, paginatedResult } = require("../utils/pagination");
const { doctorProfileFor, completeForConsultation } = require("./appointment.service");
const { APPOINTMENT_STATUSES } = require("../constants/appointment");
const { ROLES } = require("../constants/roles");
const {
  RECORD_STATUSES,
  DOCTOR_EDITABLE_FIELDS,
  NURSE_EDITABLE_FIELDS,
  PRESCRIPTION_FIELDS,
  VITALS_FIELDS,
} = require("../constants/medicalRecord");

const POPULATE = [
  { path: "patient", select: "patientId firstName lastName dob gender phone bloodGroup" },
  {
    path: "doctor",
    select: "specialization user department",
    populate: [
      { path: "user", select: "name" },
      { path: "department", select: "name" },
    ],
  },
  { path: "appointment", select: "date startTime endTime status reason" },
  { path: "createdBy", select: "name role" },
  { path: "addenda.addedBy", select: "name role" },
];

// Which fields a role may write on a draft. Two separate lists rather than one
// list filtered by role: widening the doctor's set can never widen the nurse's.
function editableFieldsFor(role) {
  if (role === ROLES.DOCTOR) return DOCTOR_EDITABLE_FIELDS;
  if (role === ROLES.NURSE) return NURSE_EDITABLE_FIELDS;
  return [];
}

// Nested objects and arrays are rebuilt field by field, because pick() only
// guards the top level: without this, vitals or a prescription line could
// carry arbitrary keys straight into the document.
function cleanVitals(value) {
  if (!value || typeof value !== "object") return undefined;
  return pick(value, VITALS_FIELDS);
}

function cleanPrescriptions(value) {
  if (!Array.isArray(value)) return undefined;
  // medicine and dispensed are owned by Phase 5 dispensing, never by the client.
  return value.map((line) => pick(line, PRESCRIPTION_FIELDS));
}

function sanitize(body, allowed) {
  const data = pick(body, allowed);

  if ("vitals" in data) {
    const vitals = cleanVitals(data.vitals);
    if (vitals) data.vitals = vitals;
    else delete data.vitals;
  }

  if ("prescriptions" in data) {
    const lines = cleanPrescriptions(data.prescriptions);
    if (lines) data.prescriptions = lines;
    else delete data.prescriptions;
  }

  return data;
}

async function assertOwningDoctor(record, user) {
  const profile = await doctorProfileFor(user);
  const owner = String(record.doctor?._id ?? record.doctor);
  if (owner !== String(profile._id)) {
    throw ApiError.forbidden("This record belongs to another doctor");
  }
  return profile;
}

async function createFromAppointment(appointmentId, user) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) throw ApiError.badRequest("Appointment not found");

  const profile = await doctorProfileFor(user);
  if (String(appointment.doctor) !== String(profile._id)) {
    throw ApiError.forbidden("This appointment belongs to another doctor");
  }

  if (appointment.status !== APPOINTMENT_STATUSES.CHECKED_IN) {
    throw ApiError.badRequest(
      `A consultation can only be started for a checked-in appointment (this one is ${appointment.status})`
    );
  }

  try {
    // patient, doctor and visitDate come from the appointment, never the body:
    // a record cannot be filed against a different patient than was seen.
    const record = await MedicalRecord.create({
      patient: appointment.patient,
      doctor: appointment.doctor,
      appointment: appointment._id,
      visitDate: appointment.date,
      status: RECORD_STATUSES.DRAFT,
      createdBy: user._id,
    });
    return record.populate(POPULATE);
  } catch (err) {
    if (err?.code === 11000) {
      throw ApiError.conflict("A record already exists for this appointment");
    }
    throw err;
  }
}

async function getById(id) {
  const record = await MedicalRecord.findById(id).populate(POPULATE);
  if (!record) throw ApiError.notFound("Medical record not found");
  return record;
}

async function getByAppointment(appointmentId) {
  return MedicalRecord.findOne({ appointment: appointmentId }).populate(POPULATE);
}

async function updateDraft(id, body, user) {
  const record = await getById(id);

  if (record.status === RECORD_STATUSES.FINAL) {
    throw ApiError.badRequest("A finalised record cannot be edited. Add an addendum instead.");
  }

  // Only the owning doctor may touch the clinical content; a nurse may write
  // vitals on anyone's draft, which is what ward observation needs.
  if (user.role === ROLES.DOCTOR) await assertOwningDoctor(record, user);

  const allowed = editableFieldsFor(user.role);
  if (!allowed.length) throw ApiError.forbidden("Not authorized to edit records");

  const data = sanitize(body, allowed);

  // Vitals merge rather than replace, so a nurse sending pulse alone does not
  // wipe a blood pressure the doctor recorded.
  if (data.vitals) {
    record.vitals = { ...(record.vitals?.toObject?.() ?? record.vitals ?? {}), ...data.vitals };
    delete data.vitals;
  }

  Object.assign(record, data);
  await record.save();
  return record.populate(POPULATE);
}

function assertFinalizable(record) {
  if (!record.diagnosis?.trim()) {
    throw ApiError.badRequest("A diagnosis is required before finalising");
  }
  if (!record.clinicalNotes?.trim() && record.prescriptions.length === 0) {
    throw ApiError.badRequest(
      "Add clinical notes or at least one prescription before finalising"
    );
  }
}

async function finalize(id, user) {
  const record = await getById(id);

  if (record.status === RECORD_STATUSES.FINAL) {
    throw ApiError.badRequest("This record is already finalised");
  }

  await assertOwningDoctor(record, user);
  assertFinalizable(record);

  const appointment = await Appointment.findById(record.appointment?._id ?? record.appointment);
  if (!appointment) throw ApiError.badRequest("The linked appointment no longer exists");

  // The appointment moves first: if that transition is illegal the record
  // stays a draft rather than being sealed against a visit never completed.
  await completeForConsultation(appointment);

  record.status = RECORD_STATUSES.FINAL;
  record.finalizedAt = new Date();
  await record.save();

  return record.populate(POPULATE);
}

async function addAddendum(id, note, user) {
  const record = await getById(id);

  if (record.status !== RECORD_STATUSES.FINAL) {
    throw ApiError.badRequest("Addenda can only be added to a finalised record");
  }

  await assertOwningDoctor(record, user);

  record.addenda.push({ note, addedBy: user._id, addedAt: new Date() });
  await record.save();

  return record.populate(POPULATE);
}

async function listForPatient(patientId, query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { patient: patientId };

  const [items, total] = await Promise.all([
    MedicalRecord.find(filter)
      .populate(POPULATE)
      .sort({ visitDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    MedicalRecord.countDocuments(filter),
  ]);

  return paginatedResult({ items, total, page, limit });
}

module.exports = {
  createFromAppointment,
  getById,
  getByAppointment,
  updateDraft,
  finalize,
  addAddendum,
  listForPatient,
};
