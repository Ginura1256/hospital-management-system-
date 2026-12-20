const { CLINIC_TIMEZONE, DATE_PATTERN } = require("../constants/appointment");
const { WEEKDAYS } = require("../constants/clinical");

// Dates ("YYYY-MM-DD") and times ("HH:mm") are stored and compared as strings,
// which sidesteps timezone drift entirely. The only place a real clock is
// needed is "what is now", and that is resolved in the clinic's zone below.

const dateParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: CLINIC_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: CLINIC_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

// en-CA formats as YYYY-MM-DD, which is exactly the stored shape.
function todayInClinic(now = new Date()) {
  return dateParts.format(now);
}

function nowMinutesInClinic(now = new Date()) {
  return toMinutes(timeParts.format(now));
}

function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function toTime(minutes) {
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

// The regex accepts 2026-02-31. Round-tripping through Date catches that: an
// overflowed day rolls into the next month and no longer matches the input.
function isValidCalendarDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isPastDate(value, now = new Date()) {
  return value < todayInClinic(now);
}

// Built from the date string itself at UTC midnight, so the weekday is a
// property of the stored value and never shifts with the server's own zone.
function weekdayOf(value) {
  const index = new Date(`${value}T00:00:00Z`).getUTCDay();
  // getUTCDay is 0 = Sunday; WEEKDAYS starts at Monday.
  return WEEKDAYS[(index + 6) % 7];
}

module.exports = {
  todayInClinic,
  nowMinutesInClinic,
  toMinutes,
  toTime,
  isValidCalendarDate,
  isPastDate,
  weekdayOf,
};
