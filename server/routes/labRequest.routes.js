const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const audit = require("../middleware/audit");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/labRequest.controller");
const validators = require("../validators/lab.validator");

const can = PERMISSIONS.labRequests;
const validId = [param("id").isMongoId().withMessage("Invalid id"), validate];

// Fixed summaries: a result value is clinical data and never enters the log.
const fixed = (text) => ({ summary: () => text });

const router = express.Router();
router.use(auth);

router.get("/", authorize(...can.read), controller.list);
router.get("/:id", authorize(...can.read), validId, controller.get);

router.post(
  "/",
  audit("create", "lab_request", fixed("Ordered laboratory tests")),
  authorize(...can.create),
  validators.requestCreate,
  validate,
  controller.create
);

// Bench actions. Lab only: a doctor ordering a test cannot also report it.
router.patch(
  "/:id/collect",
  audit("collect", "lab_request", fixed("Collected a sample")),
  authorize(...can.process),
  validId,
  controller.collect
);

router.patch(
  "/:id/result",
  audit("result", "lab_request", fixed("Entered a lab result")),
  authorize(...can.process),
  validId,
  validators.resultEntry,
  validate,
  controller.result
);

router.patch(
  "/:id/cancel",
  audit("cancel", "lab_request", fixed("Cancelled a lab request")),
  authorize(...can.cancel),
  validId,
  validators.cancel,
  validate,
  controller.cancel
);

module.exports = router;
