const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const audit = require("../middleware/audit");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/medicalRecord.controller");
const validators = require("../validators/medicalRecord.validator");

const can = PERMISSIONS.medicalRecords;
const validId = [param("id").isMongoId().withMessage("Invalid id"), validate];

// Every summary on this router is fixed text. A medical record's content is
// exactly what the audit log must never hold, so nothing is read from the
// request or the response beyond the record's id.
const fixed = (text) => ({ summary: () => text });

const router = express.Router();
router.use(auth);

router.post(
  "/",
  audit("create", "medical_record", fixed("Opened a consultation record")),
  authorize(...can.write),
  validators.create,
  validate,
  controller.create
);

// Reading a record is itself an audited act: who looked at whose notes.
router.get(
  "/:id",
  audit("view", "medical_record", fixed("Viewed a medical record")),
  authorize(...can.read),
  validId,
  controller.get
);

router.get(
  "/by-appointment/:appointmentId",
  audit("view", "medical_record", fixed("Viewed a medical record by appointment")),
  authorize(...can.read),
  param("appointmentId").isMongoId().withMessage("Invalid id"),
  validate,
  controller.getByAppointment
);

// Doctors and nurses both reach this route; the service decides which fields
// each may write, because a nurse is limited to vitals.
router.patch(
  "/:id",
  audit("update", "medical_record", fixed("Updated a medical record")),
  authorize(...can.vitals),
  validId,
  validators.update,
  validate,
  controller.update
);

router.patch(
  "/:id/finalize",
  audit("finalize", "medical_record", fixed("Finalised a medical record")),
  authorize(...can.write),
  validId,
  controller.finalize
);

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
  audit("addendum", "medical_record", fixed("Added an addendum to a medical record")),
  authorize(...can.write),
  validId,
  validators.addendum,
  validate,
  controller.addAddendum
);

module.exports = router;
