const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/invoice.controller");
const validators = require("../validators/invoice.validator");

const can = PERMISSIONS.invoices;
const validId = [param("id").isMongoId().withMessage("Invalid id"), validate];

const router = express.Router();
router.use(auth);

// Final visits with no invoice yet: the "create invoice" picker. Before /:id,
// or "billable" would be read as an id.
router.get("/billable", authorize(...can.create), controller.billable);

router.get("/", authorize(...can.read), validators.list, validate, controller.list);
router.get("/:id", authorize(...can.read), validId, controller.get);

router.post("/", authorize(...can.create), validators.create, validate, controller.create);

// Picks up charges raised after the invoice was created.
router.post("/:id/sync", authorize(...can.sync), validId, controller.sync);

router.post(
  "/:id/payments",
  authorize(...can.payment),
  validId,
  validators.payment,
  validate,
  controller.payment
);

// Writing money off and cancelling a bill: accountant only.
router.patch(
  "/:id/discount",
  authorize(...can.discount),
  validId,
  validators.discount,
  validate,
  controller.discount
);

router.patch(
  "/:id/void",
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
