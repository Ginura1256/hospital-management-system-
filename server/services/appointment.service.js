const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const Patient = require("../models/Patient");
const ApiError = require("../utils/ApiError");
const { pick } = require("./crudService");
const { assertSlotBookable } = require("./slot.service");
const { parsePagination, paginatedResult } = require("../utils/pagination");
const { isValidCalendarDate, isPastDate } = require("../utils/datetime");
const {
  APPOINTMENT_STATUSES,
  STATUS_LIST,
  canTransition,
  freesSlot,
} = require("../constants/appointment");
const {
  SELF_SCOPED_APPOINTMENT_ROLES,
  DOCTOR_ALLOWED_TRANSITIONS,
} = require("../constants/permissions");

const POPULATE = [
  { path: "patient", select: "patientId firstName lastName phone" },
  {
    path: "doctor",
    select: "specialization consultationFee user department",
    populate: [
      { path: "user", select: "name" },
      { path: "department", select: "name" },
    ],
  },
  { path: "createdBy", select: "name role" },
];

// Fields a client may set when booking. Status, isActive, cancelReason and
// createdBy are all derived on the server and deliberately absent.
const BOOK_FIELDS = ["patient", "doctor", "date", "startTime", "reason"];

async function doctorProfileFor(user) {
  const profile = await Doctor.findOne({ user: user._id }).select("_id");
  if (!profile) {
    throw ApiError.forbidden("No doctor profile is linked to this account");
  }
  return profile;
}

// Doctors see only their own appointments. The scope is applied by overwriting
// the filter, never by merging, so a crafted ?doctor= cannot widen it.
async function scopeFor(user) {
  if (!SELF_SCOPED_APPOINTMENT_ROLES.includes(user.role)) return null;
  const profile = await doctorProfileFor(user);
  return profile._id;
}

async function list(query = {}, user) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.date) {
    if (!isValidCalendarDate(query.date)) {
      throw ApiError.badRequest("Date must be a valid YYYY-MM-DD date");
    }
    filter.date = query.date;
  }

  if (query.status) {
    if (!STATUS_LIST.includes(query.status)) throw ApiError.badRequest("Unknown status");
    filter.status = query.status;
  }

  if (query.patient) filter.patient = query.patient;
  if (query.doctor) filter.doctor = query.doctor;

  const scoped = await scopeFor(user);
  if (scoped) filter.doctor = scoped;

  const [items, total] = await Promise.all([
    Appointment.find(filter)
      .populate(POPULATE)
      .sort({ date: 1, startTime: 1 })
      .skip(skip)
      .limit(limit),
    Appointment.countDocuments(filter),
  ]);

  return paginatedResult({ items, total, page, limit });
}

async function getById(id, user) {
  const appointment = await Appointment.findById(id).populate(POPULATE);
  if (!appointment) throw ApiError.notFound("Appointment not found");

  const scoped = await scopeFor(user);
  // 404 rather than 403: a doctor should not be able to confirm that another
  // doctor's appointment id exists.
  if (scoped && String(appointment.doctor?._id ?? appointment.doctor) !== String(scoped)) {
    throw ApiError.notFound("Appointment not found");
  }

  return appointment;
}

async function assertReferences(patientId, doctorId) {
  const [patient, doctor] = await Promise.all([
    Patient.findById(patientId).select("active"),
    Doctor.findById(doctorId).select("active"),
  ]);

  if (!patient) throw ApiError.badRequest("Patient not found");
  if (!patient.active) throw ApiError.badRequest("Patient is not active");
  if (!doctor) throw ApiError.badRequest("Doctor not found");
  if (!doctor.active) throw ApiError.badRequest("Doctor is not active");
}

// The unique partial index is the real guard. assertSlotBookable runs first for
// a clear message, but two simultaneous requests can both pass it, so the
// duplicate-key error is translated here rather than left to the generic
// handler, which would say "Duplicate value for: doctor, date, startTime".
function asSlotConflict(err) {
  return err?.code === 11000 ? ApiError.conflict("Slot already booked") : err;
}

async function book(body, user) {
  const data = pick(body, BOOK_FIELDS);

  if (!isValidCalendarDate(data.date)) {
    throw ApiError.badRequest("Date must be a valid YYYY-MM-DD date");
  }
  if (isPastDate(data.date)) throw ApiError.badRequest("Date cannot be in the past");

  await assertReferences(data.patient, data.doctor);
  const slot = await assertSlotBookable(data.doctor, data.date, data.startTime);

  try {
    const created = await Appointment.create({
      ...data,
      endTime: slot.endTime,
      status: APPOINTMENT_STATUSES.SCHEDULED,
      isActive: true,
      createdBy: user._id,
    });
    return created.populate(POPULATE);
  } catch (err) {
    throw asSlotConflict(err);
  }
}

async function reschedule(id, body, user) {
  const appointment = await getById(id, user);

  const movable = [APPOINTMENT_STATUSES.SCHEDULED, APPOINTMENT_STATUSES.CHECKED_IN];
  if (!movable.includes(appointment.status)) {
    throw ApiError.badRequest(`A ${appointment.status} appointment cannot be rescheduled`);
  }

  const { date, startTime } = pick(body, ["date", "startTime"]);

  if (!isValidCalendarDate(date)) {
    throw ApiError.badRequest("Date must be a valid YYYY-MM-DD date");
  }
  if (isPastDate(date)) throw ApiError.badRequest("Date cannot be in the past");

  // Excluded from the conflict check so moving an appointment to the slot it
  // already holds is not reported as a clash with itself.
  const doctorId = appointment.doctor?._id ?? appointment.doctor;
  const slot = await assertSlotBookable(doctorId, date, startTime, { excludeId: appointment._id });

  appointment.date = date;
  appointment.startTime = slot.startTime;
  appointment.endTime = slot.endTime;

  try {
    await appointment.save();
  } catch (err) {
    throw asSlotConflict(err);
  }

  return appointment.populate(POPULATE);
}

async function updateStatus(id, status, user) {
  if (!STATUS_LIST.includes(status)) throw ApiError.badRequest("Unknown status");

  // Cancelling carries a reason, so it has its own endpoint.
  if (status === APPOINTMENT_STATUSES.CANCELLED) {
    throw ApiError.badRequest("Use the cancel endpoint to cancel an appointment");
  }

  const appointment = await getById(id, user);

  if (
    SELF_SCOPED_APPOINTMENT_ROLES.includes(user.role) &&
    !DOCTOR_ALLOWED_TRANSITIONS.includes(status)
  ) {
    throw ApiError.forbidden("A doctor may only mark an appointment completed");
  }

  if (!canTransition(appointment.status, status)) {
    throw ApiError.badRequest(`Cannot change status from ${appointment.status} to ${status}`);
  }

  appointment.status = status;
  if (freesSlot(status)) appointment.isActive = false;

  await appointment.save();
  return appointment.populate(POPULATE);
}

async function cancel(id, reason, user) {
  const appointment = await getById(id, user);

  if (!canTransition(appointment.status, APPOINTMENT_STATUSES.CANCELLED)) {
    throw ApiError.badRequest(`Cannot cancel an appointment that is ${appointment.status}`);
  }

  appointment.status = APPOINTMENT_STATUSES.CANCELLED;
  appointment.cancelReason = reason;
  appointment.isActive = false;

  await appointment.save();
  return appointment.populate(POPULATE);
}

// Used when a consultation is finalised. Goes through the same transition
// table as every other status move rather than writing the field directly, so
// there is one definition of what may follow what. An appointment that is
// already completed is accepted unchanged: the record still belongs to it.
async function completeForConsultation(appointment) {
  if (appointment.status === APPOINTMENT_STATUSES.COMPLETED) return appointment;

  if (!canTransition(appointment.status, APPOINTMENT_STATUSES.COMPLETED)) {
    throw ApiError.badRequest(
      `Cannot complete an appointment that is ${appointment.status}`
    );
  }

  appointment.status = APPOINTMENT_STATUSES.COMPLETED;
  await appointment.save();
  return appointment;
}

module.exports = {
  list,
  getById,
  book,
  reschedule,
  updateStatus,
  cancel,
  doctorProfileFor,
  completeForConsultation,
};
