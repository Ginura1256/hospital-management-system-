const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const audit = require("../middleware/audit");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/invoice.controller");
const validators = require("../validators/invoice.validator");

const can = PERMISSIONS.invoices;
const validId = [param("id").isMongoId().withMessage("Invalid id"), validate];

// Invoice and receipt numbers are generated references, safe to name in the
// log. Amounts are left out on purpose: the invoice itself is the record of
// money, and the log only needs to say who acted on which bill.
const invoiceSummary = (verb) => ({
  summary: (_req, refs) => (refs.invoiceNo ? `${verb} ${refs.invoiceNo}` : verb),
});

const router = express.Router();
router.use(auth);

// Final visits with no invoice yet: the "create invoice" picker. Before /:id,
// or "billable" would be read as an id.
router.get("/billable", authorize(...can.create), controller.billable);

router.get("/", authorize(...can.read), validators.list, validate, controller.list);
router.get("/:id", authorize(...can.read), validId, controller.get);

router.post(
  "/",
  audit("create", "invoice", invoiceSummary("Raised invoice")),
  authorize(...can.create),
  validators.create,
  validate,
  controller.create
);

// Picks up charges raised after the invoice was created.
router.post(
  "/:id/sync",
  audit("sync", "invoice", invoiceSummary("Synced charges on")),
  authorize(...can.sync),
  validId,
  controller.sync
);

router.post(
  "/:id/payments",
  audit("payment", "invoice", {
    summary: (_req, refs) =>
      refs.receiptNo && refs.invoiceNo
        ? `Payment ${refs.receiptNo} on ${refs.invoiceNo}`
        : "Recorded a payment",
  }),
  authorize(...can.payment),
  validId,
  validators.payment,
  validate,
  controller.payment
);

// Writing money off and cancelling a bill: accountant only. The reason is
// free text and stays on the invoice, not in the log.
router.patch(
  "/:id/discount",
  audit("discount", "invoice", invoiceSummary("Applied a discount to")),
  authorize(...can.discount),
  validId,
  validators.discount,
  validate,
  controller.discount
);

router.patch(
  "/:id/void",
  audit("void", "invoice", invoiceSummary("Voided")),
  authorize(...can.void),
  validId,
  validators.void,
  validate,
  controller.void
);

// Printable documents. Same read permission as the invoice itself: a PDF must
// not be a way around the role check on the data inside it.
router.get("/:id/pdf", authorize(...can.read), validId, controller.invoicePdf);
router.get(
  "/:id/payments/:paymentId/pdf",
  authorize(...can.read),
  param("id").isMongoId().withMessage("Invalid id"),
  param("paymentId").isMongoId().withMessage("Invalid payment id"),
  validate,
  controller.receiptPdf
);

module.exports = router;
