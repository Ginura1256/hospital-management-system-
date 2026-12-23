const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const audit = require("../middleware/audit");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/admission.controller");
const validators = require("../validators/admission.validator");

const can = PERMISSIONS.admissions;
const validId = [param("id").isMongoId().withMessage("Invalid id"), validate];

// Admission numbers are generated references, safe to name in the log.
const summary = (verb) => ({
  summary: (_req, refs) => (refs.admissionNo ? `${verb} ${refs.admissionNo}` : verb),
});

const router = express.Router();
router.use(auth);

// Before /:id, or "bed-board" would be read as an id.
router.get("/bed-board", authorize(...can.read), controller.bedBoard);

router.get("/", authorize(...can.read), validators.list, validate, controller.list);
router.get("/:id", authorize(...can.read), validId, controller.get);

router.post(
  "/",
  audit("create", "admission", summary("Requested admission")),
  authorize(...can.request),
  validators.request,
  validate,
  controller.request
);

router.patch(
  "/:id/admit",
  audit("admit", "admission", summary("Admitted to a bed:")),
  authorize(...can.admit),
  validId,
  validators.admit,
  validate,
  controller.admit
);

router.patch(
  "/:id/transfer",
  audit("transfer", "admission", summary("Transferred")),
  authorize(...can.transfer),
  validId,
  validators.transfer,
  validate,
  controller.transfer
);

router.patch(
  "/:id/order-discharge",
  audit("order_discharge", "admission", summary("Ordered discharge for")),
  authorize(...can.orderDischarge),
  validId,
  controller.orderDischarge
);

router.patch(
  "/:id/discharge",
  audit("discharge", "admission", summary("Discharged")),
  authorize(...can.discharge),
  validId,
  controller.discharge
);

router.patch(
  "/:id/cancel",
  audit("cancel", "admission", summary("Cancelled admission request")),
  authorize(...can.cancel),
  validId,
  validators.cancel,
  validate,
  controller.cancel
);

module.exports = router;
