const express = require("express");

const router = express.Router();

router.use("/health", require("./health.routes"));
router.use("/auth", require("./auth.routes"));
router.use("/departments", require("./department.routes"));
router.use("/doctors", require("./doctor.routes"));
router.use("/patients", require("./patient.routes"));
router.use("/appointments", require("./appointment.routes"));

module.exports = router;
