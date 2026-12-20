const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/labRequest.controller");
const validators = require("../validators/lab.validator");

const can = PERMISSIONS.labRequests;
const validId = [param("id").isMongoId().withMessage("Invalid id"), validate];

const router = express.Router();
router.use(auth);

router.get("/", authorize(...can.read), controller.list);
router.get("/:id", authorize(...can.read), validId, controller.get);

router.post("/", authorize(...can.create), validators.requestCreate, validate, controller.create);

// Bench actions. Lab only: a doctor ordering a test cannot also report it.
router.patch("/:id/collect", authorize(...can.process), validId, controller.collect);
router.patch(
  "/:id/result",
  authorize(...can.process),
  validId,
  validators.resultEntry,
  validate,
  controller.result
);

router.patch(
  "/:id/cancel",
  authorize(...can.cancel),
  validId,
  validators.cancel,
  validate,
  controller.cancel
);

module.exports = router;
