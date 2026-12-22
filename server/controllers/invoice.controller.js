const service = require("../services/invoice.service");
const { invoicePdf, receiptPdf } = require("../services/pdf.service");
const ApiError = require("../utils/ApiError");

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    next(err);
  }
};

function sendPdf(res, filename) {
  res.setHeader("Content-Type", "application/pdf");
  // inline: the browser's own viewer opens it, and the download button still
  // works. attachment would force a save for what is usually just a look.
  res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
}

module.exports = {
  list: handle(async (req, res) => {
    res.json({ success: true, ...(await service.list(req.query)) });
  }),

  get: handle(async (req, res) => {
    res.json({ success: true, data: await service.getById(req.params.id) });
  }),

  billable: handle(async (_req, res) => {
    res.json({ success: true, data: await service.billableVisits() });
  }),

  create: handle(async (req, res) => {
    res.status(201).json({ success: true, data: await service.create(req.body, req.user) });
  }),

  sync: handle(async (req, res) => {
    const { invoice, added } = await service.sync(req.params.id, req.user);
    res.json({
      success: true,
      data: invoice,
      message: added === 0 ? "No new charges to add" : `Added ${added} new charge(s)`,
    });
  }),

  payment: handle(async (req, res) => {
    const { invoice, payment } = await service.addPayment(req.params.id, req.body, req.user);
    res.status(201).json({ success: true, data: invoice, payment });
  }),

  discount: handle(async (req, res) => {
    res.json({ success: true, data: await service.applyDiscount(req.params.id, req.body, req.user) });
  }),

  void: handle(async (req, res) => {
    res.json({ success: true, data: await service.voidInvoice(req.params.id, req.body, req.user) });
  }),

  invoicePdf: handle(async (req, res) => {
    const invoice = await service.getById(req.params.id);
    sendPdf(res, `${invoice.invoiceNo}.pdf`);
    invoicePdf(invoice, res);
  }),

  receiptPdf: handle(async (req, res) => {
    const invoice = await service.getById(req.params.id);
    // id() finds the subdocument; a receipt belongs to one invoice and asking
    // the wrong invoice for it is a 404, not someone else's receipt.
    const payment = invoice.payments.id(req.params.paymentId);
    if (!payment) throw ApiError.notFound("Payment not found on this invoice");

    sendPdf(res, `${payment.receiptNo}.pdf`);
    receiptPdf(invoice, payment, res);
  }),
};
