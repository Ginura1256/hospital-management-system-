const express = require("express");
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const auth = require("../middleware/auth");
const controller = require("../controllers/auth.controller");

const router = express.Router();

router.post(
  "/login",
  [
    body("username").trim().notEmpty().withMessage("Username is required"),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  validate,
  controller.login
);

router.post("/logout", controller.logout);
router.get("/me", auth, controller.me);

module.exports = router;
