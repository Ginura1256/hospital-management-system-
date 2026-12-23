const Patient = require("../models/Patient");
const Appointment = require("../models/Appointment");
const Invoice = require("../models/Invoice");
const { CLINIC_TIMEZONE } = require("../constants/appointment");
const { INVOICE_STATUSES } = require("../constants/billing");
const { AGE_BOUNDARIES, AGE_GROUP_LABELS, CSV_MAX_ROWS } = require("../constants/reports");
const { clinicDayRange } = require("../utils/datetime");
const { parsePagination, paginatedResult } = require("../utils/pagination");

// Every report projects its rows field by field. None of them reads a medical
// record, a prescription or a lab result, so there is no clinical field that
// could be returned by mistake: the pipelines never touch those collections.

const TZ = CLINIC_TIMEZONE;

function range(from, to) {
  // Half-open [start, end) in instants, covering whole clinic days.
  return { from, to, start: clinicDayRange(from).start, end: clinicDayRange(to).end };
}

// Rows for the screen are one page; rows for a CSV are the whole range up to
// the cap, plus one extra so the caller can tell the export was truncated.
function rowWindow(query, { csv }) {
  if (csv) return { skip: 0, limit: CSV_MAX_ROWS + 1, page: 1 };
  return parsePagination(query);
}

// ---------------------------------------------------------------- patients

// Age in completed years on the clinic's today. $dateDiff with unit "year"
// counts calendar-year boundaries, so someone born in December would be a
// year older all January; this subtracts one until the birthday has passed.
function ageExpression(now) {
  const part = (op, date) => ({ [op]: { date, timezone: TZ } });
  return {
    $let: {
      vars: {
        ny: part("$year", now),
        nm: part("$month", now),
        nd: part("$dayOfMonth", now),
        by: part("$year", "$dob"),
        bm: part("$month", "$dob"),
        bd: part("$dayOfMonth", "$dob"),
      },
      in: {
        $subtract: [
          { $subtract: ["$$ny", "$$by"] },
          {
            $cond: [
              {
                $or: [
                  { $lt: ["$$nm", "$$bm"] },
                  { $and: [{ $eq: ["$$nm", "$$bm"] }, { $lt: ["$$nd", "$$bd"] }] },
                ],
              },
              1,
              0,
            ],
          },
        ],
      },
    },
  };
}

async function patients(query, { csv = false } = {}) {
  const r = range(query.from, query.to);
  const { skip, limit, page } = rowWindow(query, { csv });
  const now = new Date();

  const [result] = await Patient.aggregate([
    // Registration is an event: a patient registered in the range counts even
    // if their record was later deactivated.
    { $match: { createdAt: { $gte: r.start, $lt: r.end } } },
    { $addFields: { age: ageExpression(now) } },
    {
      $facet: {
        total: [{ $count: "n" }],
        byDay: [
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
        byGender: [{ $group: { _id: "$gender", count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
        byAgeGroup: [
          {
            $bucket: {
              groupBy: "$age",
              boundaries: AGE_BOUNDARIES,
              default: "unknown",
              output: { count: { $sum: 1 } },
            },
          },
        ],
        rows: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 0,
              patientId: 1,
              name: { $concat: ["$firstName", " ", "$lastName"] },
              gender: 1,
              age: 1,
              registered: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } },
            },
          },
        ],
      },
    },
  ]);

  const total = result.total[0]?.n || 0;

  // Every age group is listed, including empty ones, so the summary always has
  // the same shape and a zero is visible rather than missing.
  const counts = Object.fromEntries(result.byAgeGroup.map((b) => [String(b._id), b.count]));
  const byAgeGroup = Object.entries(AGE_GROUP_LABELS).map(([lower, label]) => ({
    group: label,
    count: counts[lower] || 0,
  }));
  if (counts.unknown) byAgeGroup.push({ group: "unknown", count: counts.unknown });

  return {
    range: { from: r.from, to: r.to },
    summary: {
      total,
      byDay: result.byDay.map((d) => ({ date: d._id, count: d.count })),
      byGender: result.byGender.map((g) => ({ gender: g._id || "unspecified", count: g.count })),
      byAgeGroup,
    },
    ...shapeRows(result.rows, total, page, limit, csv),
  };
}

// ----------------------------------------------------------- appointments

const PATIENT_LOOKUP = [
  {
    $lookup: {
      from: "patients",
      localField: "patient",
      foreignField: "_id",
      as: "p",
      pipeline: [{ $project: { patientId: 1, firstName: 1, lastName: 1 } }],
    },
  },
  { $set: { p: { $first: "$p" } } },
];

const DOCTOR_NAME_LOOKUP = (field, as) => [
  {
    $lookup: {
      from: "doctors",
      localField: field,
      foreignField: "_id",
      as,
      pipeline: [
        {
          $lookup: {
            from: "users",
            localField: "user",
            foreignField: "_id",
            as: "u",
            // Name only: never the username, the role or anything else.
            pipeline: [{ $project: { name: 1 } }],
          },
        },
        { $project: { name: { $first: "$u.name" } } },
      ],
    },
  },
  { $set: { [as]: { $first: `$${as}` } } },
];

async function appointments(query, { csv = false } = {}) {
  const r = range(query.from, query.to);
  const { skip, limit, page } = rowWindow(query, { csv });

  const [result] = await Appointment.aggregate([
    // Appointment dates are "YYYY-MM-DD" strings, already clinic days, so the
    // range is a string comparison with no instant arithmetic.
    { $match: { date: { $gte: r.from, $lte: r.to } } },
    {
      $facet: {
        total: [{ $count: "n" }],
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        byDoctor: [
          { $group: { _id: "$doctor", count: { $sum: 1 } } },
          ...DOCTOR_NAME_LOOKUP("_id", "d"),
          { $project: { _id: 0, doctorId: "$_id", doctor: { $ifNull: ["$d.name", "Unknown"] }, count: 1 } },
          { $sort: { count: -1, doctor: 1 } },
        ],
        rows: [
          { $sort: { date: 1, startTime: 1, _id: 1 } },
          { $skip: skip },
          { $limit: limit },
          ...PATIENT_LOOKUP,
          ...DOCTOR_NAME_LOOKUP("doctor", "d"),
          {
            $project: {
              _id: 0,
              date: 1,
              time: { $concat: ["$startTime", "-", "$endTime"] },
              patientId: "$p.patientId",
              patient: { $concat: [{ $ifNull: ["$p.firstName", ""] }, " ", { $ifNull: ["$p.lastName", ""] }] },
              doctor: { $ifNull: ["$d.name", ""] },
              status: 1,
            },
          },
        ],
      },
    },
  ]);

  const total = result.total[0]?.n || 0;

  return {
    range: { from: r.from, to: r.to },
    summary: {
      total,
      byStatus: result.byStatus.map((s) => ({ status: s._id, count: s.count })),
      byDoctor: result.byDoctor,
    },
    ...shapeRows(result.rows, total, page, limit, csv),
  };
}

// ---------------------------------------------------------------- revenue

async function revenue(query, { csv = false } = {}) {
  const r = range(query.from, query.to);
  const { skip, limit, page } = rowWindow(query, { csv });

  const [result] = await Invoice.aggregate([
    // Cash basis: what was received in the range, whenever it was invoiced.
    // The first match narrows to invoices holding such a payment, using the
    // index on payments.receivedAt; the second keeps only those payments.
    {
      $match: {
        status: { $ne: INVOICE_STATUSES.VOID },
        payments: { $elemMatch: { receivedAt: { $gte: r.start, $lt: r.end } } },
      },
    },
    { $unwind: "$payments" },
    { $match: { "payments.receivedAt": { $gte: r.start, $lt: r.end } } },
    {
      $facet: {
        totals: [{ $group: { _id: null, amount: { $sum: "$payments.amount" }, count: { $sum: 1 } } }],
        byDay: [
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$payments.receivedAt", timezone: TZ } },
              amount: { $sum: "$payments.amount" },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
        byMethod: [
          { $group: { _id: "$payments.method", amount: { $sum: "$payments.amount" }, count: { $sum: 1 } } },
          { $sort: { amount: -1 } },
        ],
        rows: [
          { $sort: { "payments.receivedAt": -1, "payments._id": -1 } },
          { $skip: skip },
          { $limit: limit },
          ...PATIENT_LOOKUP,
          {
            $project: {
              _id: 0,
              receiptNo: "$payments.receiptNo",
              invoiceNo: 1,
              patientId: "$p.patientId",
              patient: { $concat: [{ $ifNull: ["$p.firstName", ""] }, " ", { $ifNull: ["$p.lastName", ""] }] },
              // Integer cents, exactly as stored. Rupees are a display concern.
              amount: "$payments.amount",
              method: "$payments.method",
              date: {
                $dateToString: { format: "%Y-%m-%d %H:%M", date: "$payments.receivedAt", timezone: TZ },
              },
            },
          },
        ],
      },
    },
  ]);

  const totals = result.totals[0] || { amount: 0, count: 0 };

  return {
    range: { from: r.from, to: r.to },
    summary: {
      total: totals.amount,
      payments: totals.count,
      byDay: result.byDay.map((d) => ({ date: d._id, amount: d.amount, count: d.count })),
      byMethod: result.byMethod.map((m) => ({ method: m._id, amount: m.amount, count: m.count })),
    },
    ...shapeRows(result.rows, totals.count, page, limit, csv),
  };
}

// ------------------------------------------------------------------ shared

function shapeRows(rows, total, page, limit, csv) {
  if (csv) {
    const truncated = rows.length > CSV_MAX_ROWS;
    return { items: truncated ? rows.slice(0, CSV_MAX_ROWS) : rows, truncated, total };
  }
  return paginatedResult({ items: rows, total, page, limit });
}

module.exports = { patients, appointments, revenue };
