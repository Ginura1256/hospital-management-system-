const service = require("../services/report.service");
const { toCsv, safeFilename } = require("../utils/csv");
const { fromCents } = require("../utils/money");
const { CSV_MAX_ROWS } = require("../constants/reports");

// What each report's CSV contains, in order. The row objects already hold only
// these fields; listing them here fixes the column order and the headers.
const CSV_COLUMNS = {
  patients: [
    { key: "patientId", header: "Patient ID" },
    { key: "name", header: "Name" },
    { key: "gender", header: "Gender" },
    { key: "age", header: "Age" },
    { key: "registered", header: "Registered" },
  ],
  appointments: [
    { key: "date", header: "Date" },
    { key: "time", header: "Time" },
    { key: "patientId", header: "Patient ID" },
    { key: "patient", header: "Patient" },
    { key: "doctor", header: "Doctor" },
    { key: "status", header: "Status" },
  ],
  revenue: [
    { key: "receiptNo", header: "Receipt No" },
    { key: "invoiceNo", header: "Invoice No" },
    { key: "patientId", header: "Patient ID" },
    { key: "patient", header: "Patient" },
    { key: "amount", header: "Amount (LKR)" },
    { key: "method", header: "Method" },
    { key: "date", header: "Date" },
  ],
};

// Display conversion, at the last moment and only for the file. Plain
// "1500.00" with no thousands separator, so a spreadsheet reads a number.
function forDisplay(type, rows) {
  if (type !== "revenue") return rows;
  return rows.map((row) => ({ ...row, amount: fromCents(row.amount).toFixed(2) }));
}

function handler(type) {
  return async (req, res, next) => {
    try {
      const csv = req.query.format === "csv";
      const report = await service[type](req.query, { csv });

      if (!csv) {
        return res.json({ success: true, data: { range: report.range, summary: report.summary }, items: report.items, pagination: report.pagination });
      }

      const note = report.truncated
        ? `Truncated: showing the first ${CSV_MAX_ROWS} of ${report.total} rows. Narrow the date range for the rest.`
        : undefined;

      const body = toCsv(CSV_COLUMNS[type], forDisplay(type, report.items), { note });
      const filename = safeFilename(`${type}-report_${report.range.from}_to_${report.range.to}.csv`);

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      // A report is a snapshot of data some roles cannot see; never cache it.
      res.setHeader("Cache-Control", "no-store");
      res.send(body);
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  patients: handler("patients"),
  appointments: handler("appointments"),
  revenue: handler("revenue"),
};
