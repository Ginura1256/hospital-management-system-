const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/medicalRecord.controller");
const validators = require("../validators/medicalRecord.validator");

const can = PERMISSIONS.medicalRecords;
const validId = [param("id").isMongoId().withMessage("Invalid id"), validate];

const router = express.Router();
router.use(auth);

router.post("/", authorize(...can.write), validators.create, validate, controller.create);

router.get("/:id", authorize(...can.read), validId, controller.get);

router.get(
  "/by-appointment/:appointmentId",
  authorize(...can.read),
  param("appointmentId").isMongoId().withMessage("Invalid id"),
  validate,
  controller.getByAppointment
);

// Doctors and nurses both reach this route; the service decides which fields
// each may write, because a nurse is limited to vitals.
router.patch(
  "/:id",
  authorize(...can.vitals),
  validId,
  validators.update,
  validate,
  controller.update
);

router.patch("/:id/finalize", authorize(...can.write), validId, controller.finalize);

// Lab requests raised during this consultation. Guarded by the lab-request
// matrix minus lab staff: the bench reaches requests through its own worklist,
// never through a medical record.
router.get(
  "/:id/lab-requests",
  authorize(...can.read),
  validId,
  require("../controllers/labRequest.controller").listForRecord
);

router.post(
  "/:id/addenda",
  authorize(...can.write),
  validId,
  validators.addendum,
  validate,
  controller.addAddendum
);

module.exports = router;
