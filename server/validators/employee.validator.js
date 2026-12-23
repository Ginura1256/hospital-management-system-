const { body } = require("express-validator");
const { isValidCalendarDate, todayInClinic } = require("../utils/datetime");

// Factories, not shared chains: express-validator chains are mutable, so calling
// .optional() on a shared instance for update would also loosen create.
const rules = {
  firstName: () =>
    body("firstName")
      .isString().withMessage("First name must be text").bail()
      .trim()
      .notEmpty().withMessage("First name is required")
      .isLength({ max: 60 }).withMessage("First name is too long"),

  lastName: () =>
    body("lastName")
      .isString().withMessage("Last name must be text").bail()
      .trim()
      .notEmpty().withMessage("Last name is required")
      .isLength({ max: 60 }).withMessage("Last name is too long"),

  jobTitle: () =>
    body("jobTitle")
      .isString().withMessage("Job title must be text").bail()
      .trim()
      .notEmpty().withMessage("Job title is required")
      .isLength({ max: 80 }).withMessage("Job title is too long"),

  joinDate: () =>
    body("joinDate")
      .custom((value) => {
        if (!isValidCalendarDate(value)) throw new Error("Join date must be a real date, YYYY-MM-DD");
        if (value > todayInClinic()) throw new Error("Join date cannot be in the future");
        return true;
      }),

  // Optional references: empty means "none".
  department: () =>
    body("department")
      .optional({ values: "falsy" })
      .isMongoId().withMessage("Invalid department"),

  user: () =>
    body("user")
      .optional({ values: "falsy" })
      .isMongoId().withMessage("Invalid user account"),

  phone: () =>
    body("phone")
      .optional({ values: "falsy" })
      .isString().trim()
      .isLength({ max: 20 }).withMessage("Phone is too long")
      .matches(/^[0-9+()\-\s]*$/).withMessage("Phone may contain digits, spaces and + ( ) - only"),

  email: () =>
    body("email")
      .optional({ values: "falsy" })
      .trim()
      .isEmail().withMessage("Invalid email")
      .isLength({ max: 120 }).withMessage("Email is too long"),
};

module.exports = {
  create: [
    rules.firstName(),
    rules.lastName(),
    rules.jobTitle(),
    rules.joinDate(),
    rules.department(),
    rules.user(),
    rules.phone(),
    rules.email(),
  ],
  update: [
    rules.firstName().optional(),
    rules.lastName().optional(),
    rules.jobTitle().optional(),
    rules.joinDate().optional(),
    rules.department(),
    rules.user(),
    rules.phone(),
    rules.email(),
  ],
};
