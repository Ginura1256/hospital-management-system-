const express = require("express");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/audit.controller");
const validators = require("../validators/audit.validator");

const router = express.Router();
router.use(auth);

// GET only. Any other method on this path falls through to the 404 handler,
// because no route here accepts it: append-only starts at the URL.
router.get(
  "/",
  authorize(...PERMISSIONS.auditLogs.read),
  validators.list,
  validate,
  controller.list
);

module.exports = router;
