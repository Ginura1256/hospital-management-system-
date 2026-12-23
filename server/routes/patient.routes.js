const { param } = require("express-validator");
const { createCrudRouter } = require("./crudRouter");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const audit = require("../middleware/audit");
const { PERMISSIONS } = require("../constants/permissions");
const service = require("../services/patient.service");
const validators = require("../validators/patient.validator");
const recordController = require("../controllers/medicalRecord.controller");

const { router } = createCrudRouter({
  resource: "patients",
  label: "Patient",
  service,
  validators,
});

// Patient history. Mounted on the patients router for a natural URL, but
// guarded by the medicalRecords matrix, NOT the patients one: every role can
// read a patient, and clinical records are narrower than that.
router.get(
  "/:id/records",
  // A patient's whole history is a view of medical records. The entry's
  // entityId is the PATIENT here, which the summary says, since the request
  // names a patient rather than one record.
  audit("view", "medical_record", { summary: () => "Viewed record history (id is the patient)" }),
  authorize(...PERMISSIONS.medicalRecords.read),
  param("id").isMongoId().withMessage("Invalid id"),
  validate,
  recordController.listForPatient
);

module.exports = router;
