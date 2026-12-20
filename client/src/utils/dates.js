// The server decides what "today" is in the clinic's timezone, not the browser's.
// The client uses the same zone so a user travelling, or a machine with a wrong
// timezone, does not see a day the API disagrees with.
const CLINIC_TIMEZONE = "Asia/Colombo";

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: CLINIC_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const longFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

// en-CA formats as YYYY-MM-DD, the shape the API stores and expects.
export function today() {
  return dateFormatter.format(new Date());
}

export function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Read back at UTC so the label always matches the stored string.
export function formatDate(dateStr) {
  if (!dateStr) return "";
  return longFormatter.format(new Date(`${dateStr}T00:00:00Z`));
}

export function isPast(dateStr) {
  return dateStr < today();
}
