const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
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
  authorize(...can.dispense),
  validators.dispense,
  validate,
  controller.dispense
);

router.get("/dispensings", authorize(...can.read), controller.dispensings);
router.get("/alerts", authorize(...can.read), controller.alerts);

module.exports = router;
