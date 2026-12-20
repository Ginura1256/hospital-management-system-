const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const ApiError = require("../utils/ApiError");
const {
  todayInClinic,
  nowMinutesInClinic,
  toMinutes,
  toTime,
  weekdayOf,
  isValidCalendarDate,
  isPastDate,
} = require("../utils/datetime");

// Every slot the doctor's weekly availability produces for this date, ignoring
// bookings. A window that does not divide evenly by slotMinutes drops its
// trailing remainder rather than offering a short appointment.
function generateSlots(doctor, date) {
  const weekday = weekdayOf(date);
  const size = doctor.slotMinutes || 30;
  const slots = [];

  for (const window of doctor.availability || []) {
    if (window.day !== weekday) continue;

    const end = toMinutes(window.endTime);
    for (let start = toMinutes(window.startTime); start + size <= end; start += size) {
      slots.push({ startTime: toTime(start), endTime: toTime(start + size) });
    }
  }

  // Overlapping availability windows would otherwise produce the same start
  // twice, and a duplicate start cannot both be bookable.
  const seen = new Set();
  return slots
    .filter((slot) => !seen.has(slot.startTime) && seen.add(slot.startTime))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

async function bookedStartTimes(doctorId, date, { excludeId } = {}) {
  const filter = { doctor: doctorId, date, isActive: true };
  if (excludeId) filter._id = { $ne: excludeId };

  const booked = await Appointment.find(filter).select("startTime").lean();
  return new Set(booked.map((a) => a.startTime));
}

// Slots still open for booking. Past slots on today's date are excluded, using
// the slot's start: once a slot has begun it is no longer offered.
async function availableSlots(doctorId, date, { excludeId } = {}) {
  if (!isValidCalendarDate(date)) throw ApiError.badRequest("Date must be a valid YYYY-MM-DD date");

  const doctor = await Doctor.findById(doctorId);
  if (!doctor) throw ApiError.notFound("Doctor not found");
  if (!doctor.active) throw ApiError.badRequest("Doctor is not active");

  if (isPastDate(date)) return { date, doctor: doctor._id, slots: [] };

  const generated = generateSlots(doctor, date);
  const taken = await bookedStartTimes(doctorId, date, { excludeId });

  const isToday = date === todayInClinic();
  const cutoff = nowMinutesInClinic();

  const slots = generated
    .filter((slot) => !(isToday && toMinutes(slot.startTime) <= cutoff))
    .map((slot) => ({ ...slot, booked: taken.has(slot.startTime) }));

  return { date, doctor: doctor._id, slotMinutes: doctor.slotMinutes, slots };
}

// Booking and rescheduling both need the same answer: is this exact start time
// a real slot for this doctor on this date, and is it still open?
async function assertSlotBookable(doctorId, date, startTime, { excludeId } = {}) {
  const { slots } = await availableSlots(doctorId, date, { excludeId });

  const match = slots.find((slot) => slot.startTime === startTime);
  if (!match) {
    throw ApiError.badRequest("That time is not an available slot for this doctor on this date");
  }
  if (match.booked) throw ApiError.conflict("Slot already booked");

  return match;
}

module.exports = { generateSlots, availableSlots, assertSlotBookable, bookedStartTimes };
