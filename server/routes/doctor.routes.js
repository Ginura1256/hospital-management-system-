const { param } = require("express-validator");
const { createCrudRouter } = require("./crudRouter");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const { PERMISSIONS } = require("../constants/permissions");
const service = require("../services/doctor.service");
const validators = require("../validators/doctor.validator");
const appointmentValidators = require("../validators/appointment.validator");
const appointmentController = require("../controllers/appointment.controller");

const { router } = createCrudRouter({
  resource: "doctors",
  label: "Doctor",
  service,
  validators,
  buildQuery: (req) => ({
    ...req.query,
    filters: { ...(req.query.department && { department: req.query.department }) },
  }),
});

// Free-slot lookup lives under the doctor it belongs to. createCrudRouter has
// already applied auth to this router, and "/:id/slots" is a distinct path from
// "/:id", so registration order does not matter.
router.get(
  "/:id/slots",
  authorize(...PERMISSIONS.appointments.slots),
  param("id").isMongoId().withMessage("Invalid id"),
  appointmentValidators.slots,
  validate,
  appointmentController.slots
);

module.exports = router;
