const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const audit = require("../middleware/audit");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/appointment.controller");
const validators = require("../validators/appointment.validator");

const can = PERMISSIONS.appointments;
const validId = [param("id").isMongoId().withMessage("Invalid id"), validate];

// Appointments do not use createCrudRouter: cancel needs a body, status moves
// are not a generic update, and isActive is slot occupancy rather than a soft
// delete, so the generic list filter would be wrong here.
const router = express.Router();
router.use(auth);

router.get("/", authorize(...can.read), controller.list);
router.get("/:id", authorize(...can.read), validId, controller.get);

router.post(
  "/",
  audit("create", "appointment", { summary: () => "Booked an appointment" }),
  authorize(...can.write),
  validators.book,
  validate,
  controller.book
);

router.patch(
  "/:id/reschedule",
  audit("reschedule", "appointment", { summary: () => "Rescheduled an appointment" }),
  authorize(...can.write),
  validId,
  validators.reschedule,
  validate,
  controller.reschedule
);

router.patch(
  "/:id/status",
  // The new status is a workflow state (checked_in, completed...), not clinical.
  audit("status_change", "appointment", {
    summary: (_req, refs) =>
      refs.status ? `Appointment status set to ${refs.status}` : "Changed appointment status",
  }),
  authorize(...can.statusWrite),
  validId,
  validators.status,
  validate,
  controller.updateStatus
);

router.patch(
  "/:id/cancel",
  // The cancel reason is free text and stays out of the log.
  audit("cancel", "appointment", { summary: () => "Cancelled an appointment" }),
  authorize(...can.write),
  validId,
  validators.cancel,
  validate,
  controller.cancel
);

module.exports = router;
