const PDFDocument = require("pdfkit");
const { formatCents } = require("../utils/money");

// Documents are streamed straight to the response rather than buffered: a bill
// is small, but nothing here needs to hold one in memory to send it.
//
// Only fields already present on a billing response are printed. The medical
// record is never loaded, so no clinical content can reach a printed bill.

const HOSPITAL = {
  name: "City General Hospital",
  address: "No. 42, Hospital Road, Colombo 07, Sri Lanka",
  contact: "Tel +94 11 234 5678  ·  accounts@citygeneral.example",
};

const COLUMNS = { description: 50, qty: 320, unit: 370, amount: 460 };
const RIGHT_EDGE = 545;

function patientName(patient) {
  if (!patient) return "-";
  return `${patient.firstName || ""} ${patient.lastName || ""}`.trim() || "-";
}

function formatDate(value) {
  if (!value) return "-";
  // The clinic's own zone, so a bill printed at 9pm does not read as tomorrow.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function header(doc, title) {
  doc.fontSize(18).font("Helvetica-Bold").text(HOSPITAL.name, { align: "center" });
  doc.fontSize(9).font("Helvetica").text(HOSPITAL.address, { align: "center" });
  doc.text(HOSPITAL.contact, { align: "center" });
  doc.moveDown(1);

  doc.fontSize(14).font("Helvetica-Bold").text(title, { align: "center" });
  doc.moveDown(1);

  doc
    .moveTo(COLUMNS.description, doc.y)
    .lineTo(RIGHT_EDGE, doc.y)
    .strokeColor("#999999")
    .stroke();
  doc.moveDown(0.8);
}

// Two columns of label/value pairs, used for both the patient block and the
// receipt's payment block.
function detailRows(doc, rows) {
  doc.fontSize(10);
  rows.forEach(([label, value]) => {
    const y = doc.y;
    doc.font("Helvetica-Bold").text(`${label}:`, COLUMNS.description, y, { width: 110 });
    doc.font("Helvetica").text(String(value), COLUMNS.description + 115, y, { width: 350 });
    doc.moveDown(0.3);
  });
  doc.moveDown(0.6);
}

function tableHeader(doc) {
  const y = doc.y;
  doc.fontSize(10).font("Helvetica-Bold");
  doc.text("Description", COLUMNS.description, y, { width: 260 });
  doc.text("Qty", COLUMNS.qty, y, { width: 40, align: "right" });
  doc.text("Unit (Rs)", COLUMNS.unit, y, { width: 80, align: "right" });
  doc.text("Amount (Rs)", COLUMNS.amount, y, { width: 85, align: "right" });
  doc.moveDown(0.4);
  doc.moveTo(COLUMNS.description, doc.y).lineTo(RIGHT_EDGE, doc.y).stroke();
  doc.moveDown(0.4);
}

function lineRow(doc, item) {
  const y = doc.y;
  doc.fontSize(10).font("Helvetica");
  doc.text(item.description, COLUMNS.description, y, { width: 260 });
  const rowHeight = doc.y - y;
  doc.text(String(item.quantity), COLUMNS.qty, y, { width: 40, align: "right" });
  doc.text(formatCents(item.unitPrice), COLUMNS.unit, y, { width: 80, align: "right" });
  doc.text(formatCents(item.amount), COLUMNS.amount, y, { width: 85, align: "right" });
  // A long description wraps; the row has to advance by the tallest cell.
  doc.y = y + Math.max(rowHeight, 14);
  doc.moveDown(0.2);
}

function totalRow(doc, label, value, { bold = false } = {}) {
  const y = doc.y;
  doc.fontSize(bold ? 11 : 10).font(bold ? "Helvetica-Bold" : "Helvetica");
  doc.text(label, COLUMNS.unit - 120, y, { width: 200, align: "right" });
  doc.text(formatCents(value), COLUMNS.amount, y, { width: 85, align: "right" });
  doc.moveDown(0.35);
}

function footer(doc, note) {
  doc.moveDown(1.5);
  doc.fontSize(8).font("Helvetica").fillColor("#666666");
  doc.text(note, COLUMNS.description, doc.y, { width: RIGHT_EDGE - COLUMNS.description });
  doc.fillColor("#000000");
}

function invoicePdf(invoice, stream) {
  const doc = new PDFDocument({ size: "A4", margin: 50 });
  doc.pipe(stream);

  header(doc, invoice.status === "void" ? "TAX INVOICE (VOID)" : "TAX INVOICE");

  detailRows(doc, [
    ["Invoice No", invoice.invoiceNo],
    ["Date", formatDate(invoice.createdAt)],
    ["Patient", patientName(invoice.patient)],
    ["Patient ID", invoice.patient?.patientId || "-"],
    ["Status", invoice.status.toUpperCase()],
  ]);

  tableHeader(doc);
  invoice.lineItems.forEach((item) => lineRow(doc, item));

  doc.moveDown(0.4);
  doc.moveTo(COLUMNS.unit - 120, doc.y).lineTo(RIGHT_EDGE, doc.y).stroke();
  doc.moveDown(0.5);

  totalRow(doc, "Subtotal", invoice.subtotal);
  if (invoice.discount?.amount > 0) {
    totalRow(doc, `Discount (${invoice.discount.reason || "approved"})`, -invoice.discount.amount);
  }
  totalRow(doc, "Total", invoice.total, { bold: true });
  totalRow(doc, "Paid", invoice.amountPaid);
  totalRow(doc, "Balance due", invoice.balance, { bold: true });

  if (invoice.payments?.length) {
    doc.moveDown(1);
    doc.fontSize(11).font("Helvetica-Bold").text("Payments", COLUMNS.description);
    doc.moveDown(0.3);
    invoice.payments.forEach((payment) => {
      doc
        .fontSize(9)
        .font("Helvetica")
        .text(
          `${payment.receiptNo}  ·  ${formatDate(payment.receivedAt)}  ·  ` +
            `${payment.method.replace("_", " ")}  ·  Rs ${formatCents(payment.amount)}` +
            (payment.reference ? `  ·  ref ${payment.reference}` : ""),
          COLUMNS.description
        );
      doc.moveDown(0.2);
    });
  }

  if (invoice.status === "void") {
    footer(doc, `This invoice has been voided. Reason: ${invoice.voidReason || "not stated"}`);
  } else {
    footer(doc, "Computer-generated invoice. Amounts in Sri Lankan Rupees.");
  }

  doc.end();
  return doc;
}

function receiptPdf(invoice, payment, stream) {
  const doc = new PDFDocument({ size: "A4", margin: 50 });
  doc.pipe(stream);

  header(doc, "PAYMENT RECEIPT");

  detailRows(doc, [
    ["Receipt No", payment.receiptNo],
    ["Date", formatDate(payment.receivedAt)],
    ["Invoice No", invoice.invoiceNo],
    ["Patient", patientName(invoice.patient)],
    ["Patient ID", invoice.patient?.patientId || "-"],
    ["Method", payment.method.replace("_", " ")],
    ["Reference", payment.reference || "-"],
    ["Received by", payment.receivedBy?.name || "-"],
  ]);

  doc.moveTo(COLUMNS.description, doc.y).lineTo(RIGHT_EDGE, doc.y).stroke();
  doc.moveDown(0.6);

  totalRow(doc, "Amount received", payment.amount, { bold: true });
  doc.moveDown(0.3);
  totalRow(doc, "Invoice total", invoice.total);
  totalRow(doc, "Total paid to date", invoice.amountPaid);
  totalRow(doc, "Balance due", invoice.balance, { bold: true });

  footer(doc, "Computer-generated receipt. Amounts in Sri Lankan Rupees.");

  doc.end();
  return doc;
}

module.exports = { invoicePdf, receiptPdf };
