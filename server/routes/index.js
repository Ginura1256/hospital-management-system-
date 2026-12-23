const express = require("express");

const router = express.Router();

router.use("/health", require("./health.routes"));
router.use("/auth", require("./auth.routes"));
router.use("/departments", require("./department.routes"));
router.use("/doctors", require("./doctor.routes"));
router.use("/patients", require("./patient.routes"));
router.use("/appointments", require("./appointment.routes"));
router.use("/records", require("./medicalRecord.routes"));
router.use("/lab-tests", require("./labTest.routes"));
router.use("/lab-requests", require("./labRequest.routes"));
router.use("/medicines", require("./medicine.routes"));
router.use("/pharmacy", require("./pharmacy.routes"));
router.use("/invoices", require("./invoice.routes"));
router.use("/dashboard", require("./dashboard.routes"));
router.use("/reports", require("./report.routes"));
router.use("/employees", require("./employee.routes"));
router.use("/audit-logs", require("./audit.routes"));
router.use("/wards", require("./ward.routes"));
router.use("/beds", require("./bed.routes"));
router.use("/admissions", require("./admission.routes"));

module.exports = router;
