const { body } = require("express-validator");
const { GENDERS, BLOOD_GROUPS } = require("../constants/clinical");

// Factories, not shared chains: express-validator chains are mutable, so calling
// .optional() on a shared instance for update would also loosen create.
const rules = {
  firstName: () =>
    body("firstName")
      .trim()
      .notEmpty()
      .withMessage("First name is required")
      .isLength({ max: 60 })
      .withMessage("First name is too long"),

  lastName: () =>
    body("lastName")
      .trim()
      .notEmpty()
      .withMessage("Last name is required")
      .isLength({ max: 60 })
      .withMessage("Last name is too long"),

  dob: () =>
    body("dob")
      .notEmpty()
      .withMessage("Date of birth is required")
      .isISO8601()
      .withMessage("Date of birth must be a valid date")
      .custom((value) => {
        if (new Date(value) > new Date()) throw new Error("Date of birth cannot be in the future");
        return true;
      }),

  gender: () =>
    body("gender").isIn(GENDERS).withMessage(`Gender must be one of: ${GENDERS.join(", ")}`),

  phone: () =>
    body("phone")
      .trim()
      .notEmpty()
      .withMessage("Phone is required")
      .isLength({ max: 20 })
      .withMessage("Phone is too long"),

  email: () =>
    body("email").optional({ values: "falsy" }).trim().isEmail().withMessage("Invalid email"),

  address: () => body("address").optional().trim().isLength({ max: 300 }),

  emergencyName: () => body("emergencyContact.name").optional().trim().isLength({ max: 100 }),

  emergencyPhone: () => body("emergencyContact.phone").optional().trim().isLength({ max: 20 }),

  bloodGroup: () =>
    body("bloodGroup")
      .optional({ values: "falsy" })
      .isIn(BLOOD_GROUPS)
      .withMessage("Invalid blood group"),
};

module.exports = {
  create: Object.values(rules).map((rule) => rule()),

  // On update every field is optional, but still validated when supplied.
  update: [
    rules.firstName().optional(),
    rules.lastName().optional(),
    rules.dob().optional(),
    rules.gender().optional(),
    rules.phone().optional(),
    rules.email(),
    rules.address(),
    rules.emergencyName(),
    rules.emergencyPhone(),
    rules.bloodGroup(),
  ],
};
