const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const audit = require("../middleware/audit");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/pharmacy.controller");
const validators = require("../validators/pharmacy.validator");

const can = PERMISSIONS.pharmacy;

const router = express.Router();
router.use(auth);

router.get("/prescriptions", authorize(...can.read), controller.queue);

router.get(
  "/prescriptions/:id",
  authorize(...can.read),
  param("id").isMongoId().withMessage("Invalid id"),
  validate,
  controller.queueItem
);

router.post(
  "/dispense",
  // Which medicine was handed over is pharmacy data, but it is also part of a
  // prescription, so the summary stays generic and the id points at the row.
  audit("dispense", "dispensing", { summary: () => "Dispensed a prescription line" }),
  authorize(...can.dispense),
  validators.dispense,
  validate,
  controller.dispense
);

router.get("/dispensings", authorize(...can.read), controller.dispensings);
router.get("/alerts", authorize(...can.read), controller.alerts);

module.exports = router;
