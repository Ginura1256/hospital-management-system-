const Patient = require("../models/Patient");
const Appointment = require("../models/Appointment");
const Invoice = require("../models/Invoice");
const LabRequest = require("../models/LabRequest");
const MedicalRecord = require("../models/MedicalRecord");
const { ROLES } = require("../constants/roles");
const { APPOINTMENT_STATUSES } = require("../constants/appointment");
const { LAB_STATUSES } = require("../constants/lab");
const { RECORD_STATUSES } = require("../constants/medicalRecord");
const { INVOICE_STATUSES } = require("../constants/billing");
const medicineService = require("./medicine.service");
const Admission = require("../models/Admission");
const Ward = require("../models/Ward");
const Bed = require("../models/Bed");
const { ADMISSION_STATUSES } = require("../constants/admission");
const { doctorProfileFor } = require("./appointment.service");
const {
  todayInClinic,
  clinicDayRange,
  clinicMonthRange,
  lastClinicDates,
} = require("../utils/datetime");
const ApiError = require("../utils/ApiError");

// A role gets only the cards it is allowed to see, and the cards it is not
// allowed to see are never computed. Returning everything and letting the
// client hide some would put revenue in a doctor's network tab.

// Revenue is cash basis: the sum of payments actually received, not of invoice
// totals. An unpaid invoice is not income. Payments live inside the invoice, so
// the aggregation unwinds them and filters on receivedAt.
async function revenueBetween(start, end) {
  const [row] = await Invoice.aggregate([
    // Void invoices cannot hold a payment (voiding requires amountPaid 0), but
    // excluding them keeps the pipeline honest if that rule ever loosens.
    { $match: { status: { $ne: INVOICE_STATUSES.VOID }, "payments.0": { $exists: true } } },
    { $unwind: "$payments" },
    { $match: { "payments.receivedAt": { $gte: start, $lt: end } } },
    { $group: { _id: null, total: { $sum: "$payments.amount" }, count: { $sum: 1 } } },
  ]);

  return { total: row?.total || 0, count: row?.count || 0 };
}

async function outstandingBalance() {
  const [row] = await Invoice.aggregate([
    { $match: { status: { $in: [INVOICE_STATUSES.UNPAID, INVOICE_STATUSES.PARTIAL] } } },
    { $group: { _id: null, total: { $sum: "$balance" }, count: { $sum: 1 } } },
  ]);

  return { total: row?.total || 0, count: row?.count || 0 };
}

// Appointment dates are "YYYY-MM-DD" strings, so "today" is a string equality
// and needs no instant arithmetic at all.
function todayAppointmentFilter(date) {
  return { date, isActive: true };
}

async function countToday(date, extra = {}) {
  return Appointment.countDocuments({ ...todayAppointmentFilter(date), ...extra });
}

// key: a stable name for what the card counts, so the client can link a
// card to the page behind it without matching on its label text. Cards that
// count the same thing for different roles share a key.
const card = (key, label, value, extra = {}) => ({ key, label, value, ...extra });

// Beds in use across active wards. Occupancy comes from the admissions that
// hold a bed, never from a flag on the bed, so it cannot drift.
async function bedCounts() {
  const activeWards = await Ward.find({ active: true }).distinct("_id");
  const [total, outOfService, occupied] = await Promise.all([
    Bed.countDocuments({ active: true, ward: { $in: activeWards } }),
    Bed.countDocuments({ active: true, outOfService: true, ward: { $in: activeWards } }),
    Admission.countDocuments({ holdsBed: true }),
  ]);
  return { total, occupied, free: Math.max(0, total - occupied - outOfService) };
}

const countAdmissions = (status, extra = {}) => Admission.countDocuments({ status, ...extra });

// One builder per role. Each returns only that role's cards.
const BUILDERS = {
  async [ROLES.ADMIN](_user, date) {
    const day = clinicDayRange(date);

    const [patients, appointments, revenue, outstanding, pendingLabs, alerts, beds] = await Promise.all([
      Patient.countDocuments({ active: true }),
      countToday(date),
      revenueBetween(day.start, day.end),
      outstandingBalance(),
      LabRequest.countDocuments({
        status: { $in: [LAB_STATUSES.REQUESTED, LAB_STATUSES.SAMPLE_COLLECTED] },
      }),
      medicineService.alertCounts(),
      bedCounts(),
    ]);

    return [
      card("totalPatients", "Total patients", patients),
      card("appointmentsToday", "Today's appointments", appointments),
      card("bedsOccupied", "Beds occupied", beds.occupied, { hint: `of ${beds.total} beds` }),
      card("revenueToday", "Revenue today", revenue.total, { money: true }),
      card("outstandingBalance", "Outstanding balance", outstanding.total, {
        money: true,
        hint: `${outstanding.count} open`,
      }),
      card("labPending", "Pending lab requests", pendingLabs),
      card("lowStock", "Low stock", alerts.lowStock, { hint: "medicines" }),
      card("expiringSoon", "Expiring soon", alerts.expiringSoon, { hint: "within 30 days" }),
      card("expired", "Expired", alerts.expired, { hint: "remove from shelf" }),
    ];
  },

  async [ROLES.DOCTOR](user, date) {
    // Scoped to the caller's own profile, resolved the same way the appointment
    // and lab services resolve it. A doctor user without a profile has nothing
    // to count rather than counting everybody's.
    const profile = await doctorProfileFor(user);
    if (!profile) {
      return [card("myAppointmentsToday", "My appointments today", 0), card("labResults", "Lab results to review", 0)];
    }

    const [appointments, results, inpatients] = await Promise.all([
      countToday(date, { doctor: profile._id }),
      LabRequest.countDocuments({ doctor: profile._id, status: LAB_STATUSES.RESULTED }),
      Admission.countDocuments({ doctor: profile._id, holdsBed: true }),
    ]);

    return [
      card("myAppointmentsToday", "My appointments today", appointments),
      card("labResults", "Lab results to review", results),
      card("myInpatients", "My inpatients", inpatients),
    ];
  },

  async [ROLES.RECEPTIONIST](_user, date) {
    const [appointments, waiting, unpaid, awaitingBed, beds] = await Promise.all([
      countToday(date),
      countToday(date, { status: APPOINTMENT_STATUSES.CHECKED_IN }),
      Invoice.countDocuments({
        status: { $in: [INVOICE_STATUSES.UNPAID, INVOICE_STATUSES.PARTIAL] },
      }),
      countAdmissions(ADMISSION_STATUSES.REQUESTED),
      bedCounts(),
    ]);

    return [
      card("appointmentsToday", "Today's appointments", appointments),
      card("checkedIn", "Waiting (checked in)", waiting),
      card("openInvoices", "Unpaid invoices", unpaid),
      card("admissionsWaiting", "Waiting for a bed", awaitingBed, { hint: "admission requests" }),
      card("bedsFree", "Beds free", beds.free, { hint: `of ${beds.total} beds` }),
    ];
  },

  async [ROLES.ACCOUNTANT](_user, date) {
    const day = clinicDayRange(date);
    const month = clinicMonthRange(date);

    const [today, thisMonth, outstanding, openCount] = await Promise.all([
      revenueBetween(day.start, day.end),
      revenueBetween(month.start, month.end),
      outstandingBalance(),
      Invoice.countDocuments({
        status: { $in: [INVOICE_STATUSES.UNPAID, INVOICE_STATUSES.PARTIAL] },
      }),
    ]);

    return [
      card("revenueToday", "Revenue today", today.total, { money: true, hint: `${today.count} payments` }),
      card("revenueMonth", "Revenue this month", thisMonth.total, { money: true }),
      card("outstandingBalance", "Outstanding balance", outstanding.total, { money: true }),
      card("openInvoices", "Unpaid or partial", openCount, { hint: "invoices" }),
    ];
  },

  async [ROLES.LAB]() {
    const [pending, urgent] = await Promise.all([
      LabRequest.countDocuments({
        status: { $in: [LAB_STATUSES.REQUESTED, LAB_STATUSES.SAMPLE_COLLECTED] },
      }),
      LabRequest.countDocuments({
        status: { $in: [LAB_STATUSES.REQUESTED, LAB_STATUSES.SAMPLE_COLLECTED] },
        priority: "urgent",
      }),
    ]);

    return [card("labPending", "Pending requests", pending), card("labUrgent", "Urgent", urgent, { hint: "of those pending" })];
  },

  async [ROLES.PHARMACIST]() {
    const [waiting, alerts] = await Promise.all([
      // Final records still holding at least one undispensed prescription.
      MedicalRecord.countDocuments({
        status: RECORD_STATUSES.FINAL,
        prescriptions: { $elemMatch: { dispensed: false } },
      }),
      medicineService.alertCounts(),
    ]);

    return [
      card("prescriptionsWaiting", "Prescriptions waiting", waiting),
      card("lowStock", "Low stock", alerts.lowStock, { hint: "medicines" }),
      card("expiringSoon", "Expiring soon", alerts.expiringSoon, { hint: "within 30 days" }),
      card("expired", "Expired", alerts.expired, { hint: "remove from shelf" }),
    ];
  },

  async [ROLES.NURSE](_user, date) {
    const [appointments, checkedIn, inpatients, discharges] = await Promise.all([
      countToday(date),
      countToday(date, { status: APPOINTMENT_STATUSES.CHECKED_IN }),
      Admission.countDocuments({ holdsBed: true }),
      countAdmissions(ADMISSION_STATUSES.DISCHARGE_ORDERED),
    ]);

    return [
      card("appointmentsToday", "Today's appointments", appointments),
      card("checkedIn", "Checked-in patients", checkedIn),
      card("inpatients", "Inpatients", inpatients),
      card("dischargesPending", "Discharges to complete", discharges, { hint: "ordered by a doctor" }),
    ];
  },
};

async function summary(user) {
  const date = todayInClinic();
  const build = BUILDERS[user.role];

  // A role with no builder gets an empty board, never another role's cards.
  if (!build) return { date, cards: [] };

  return { date, cards: await build(user, date) };
}

// Payments per clinic day for the last 7 days, oldest first. Days with no
// takings are returned as zero rather than omitted, so the chart keeps its
// shape and a quiet Sunday is visible instead of invisible.
async function revenueLastDays(days = 7) {
  const dates = lastClinicDates(days, todayInClinic());
  const { start } = clinicDayRange(dates[0]);
  const { end } = clinicDayRange(dates[dates.length - 1]);

  const rows = await Invoice.aggregate([
    { $match: { status: { $ne: INVOICE_STATUSES.VOID }, "payments.0": { $exists: true } } },
    { $unwind: "$payments" },
    { $match: { "payments.receivedAt": { $gte: start, $lt: end } } },
    {
      $group: {
        // Bucket by the clinic's own calendar day, not the server's. Without
        // the timezone argument every payment before 05:30 local would be
        // counted against the previous date.
        _id: {
          $dateToString: {
            format: "%Y-%m-%d",
            date: "$payments.receivedAt",
            timezone: "Asia/Colombo",
          },
        },
        total: { $sum: "$payments.amount" },
      },
    },
  ]);

  const byDate = new Map(rows.map((row) => [row._id, row.total]));

  return {
    from: dates[0],
    to: dates[dates.length - 1],
    series: dates.map((date) => ({ date, total: byDate.get(date) || 0 })),
  };
}

function assertRevenueAccess(user) {
  if (user.role !== ROLES.ADMIN && user.role !== ROLES.ACCOUNTANT) {
    throw ApiError.forbidden("Not authorized");
  }
}

module.exports = { summary, revenueLastDays, assertRevenueAccess };
