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

// Everything above works in strings and never needs a real instant. Payments do:
// receivedAt is a Date, so "revenue today" has to compare instants, and a day
// boundary in Colombo is not a day boundary in UTC. Render runs in UTC, so
// using the server's own midnight would start the business day at 05:30 local
// and credit five and a half hours of takings to the wrong date.

const instantParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: CLINIC_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

// How far ahead of UTC the clinic is at a given instant, in milliseconds.
// Colombo is a fixed +05:30 with no daylight saving, so this could be a
// constant; it is derived so that changing CLINIC_TIMEZONE stays sufficient.
function clinicOffsetMs(instant) {
  const parts = Object.fromEntries(
    instantParts.formatToParts(instant).map(({ type, value }) => [type, value])
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour === "24" ? "0" : parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );
  // Sub-second precision is irrelevant to a day boundary.
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

// The instant at which the given clinic date begins.
function clinicMidnight(date) {
  const naive = Date.parse(`${date}T00:00:00Z`);
  // The offset is measured at roughly the right instant and then applied; a
  // half-hour zone never shifts enough for that approximation to pick the
  // wrong side of a boundary.
  return new Date(naive - clinicOffsetMs(new Date(naive)));
}

// Half-open [start, end): the natural shape for a Mongo range query, and it
// cannot double-count an event landing exactly on midnight.
function clinicDayRange(date) {
  const start = clinicMidnight(date);
  const next = new Date(Date.parse(`${date}T00:00:00Z`) + 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  return { start, end: clinicMidnight(next) };
}

// First day of the month containing `date`, up to the first day of the next.
function clinicMonthRange(date) {
  const [year, month] = date.split("-").map(Number);
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const firstOfNext = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
  return { start: clinicMidnight(first), end: clinicMidnight(firstOfNext) };
}

// n clinic dates ending at `date` inclusive, oldest first. Used by the 7-day
// revenue series, which must show empty days rather than omitting them.
function lastClinicDates(n, date) {
  const base = Date.parse(`${date}T00:00:00Z`);
  const dates = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    dates.push(new Date(base - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  }
  return dates;
}

// Whole clinic days from one instant to another: the number of Colombo
// midnights crossed. 23:50 to 00:10 is one; 08:00 to 20:00 the same day is
// zero. This is the bed-night census rule: a night belongs to the bed the
// patient was in at midnight.
function clinicMidnightsBetween(from, to) {
  const day = (instant) => Date.parse(`${todayInClinic(instant)}T00:00:00Z`) / 86400000;
  return Math.max(0, Math.round(day(to) - day(from)));
}

module.exports = {
  clinicMidnightsBetween,
  todayInClinic,
  nowMinutesInClinic,
  toMinutes,
  toTime,
  isValidCalendarDate,
  isPastDate,
  weekdayOf,
  clinicMidnight,
  clinicDayRange,
  clinicMonthRange,
  lastClinicDates,
};
