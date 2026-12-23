const express = require("express");
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const auth = require("../middleware/auth");
const { loginLimiters } = require("../middleware/rateLimit");
const controller = require("../controllers/auth.controller");

const router = express.Router();

router.post(
  "/login",
  // Before validation, so a flood of malformed requests is counted as well.
  ...loginLimiters,
  [
    // isString first. Without it an array username reached toLowerCase() and
    // an object password reached bcrypt, and both came back as a 500 with a
    // stack trace. The length caps bound the work bcrypt is asked to do.
    body("username")
      .isString()
      .withMessage("Username must be text")
      .bail()
      .trim()
      .notEmpty()
      .withMessage("Username is required")
      .isLength({ max: 40 })
      .withMessage("Username is too long"),
    body("password")
      .isString()
      .withMessage("Password must be text")
      .bail()
      .notEmpty()
      .withMessage("Password is required")
      .isLength({ max: 128 })
      .withMessage("Password is too long"),
  ],
  validate,
  controller.login
);

// No auth middleware: logging out must work with an expired or missing cookie.
// The controller reads the cookie itself, only to record who logged out.
router.post("/logout", controller.logout);
router.get("/me", auth, controller.me);

module.exports = router;
