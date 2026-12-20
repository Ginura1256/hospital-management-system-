const { body } = require("express-validator");

// Each rule is a factory. express-validator chains are mutable builders, so a
// shared chain with .optional() applied for update would also loosen create.
const name = () =>
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ max: 100 })
    .withMessage("Name is too long");

const description = () =>
  body("description")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description is too long");

module.exports = {
  create: [name(), description()],
  update: [name().optional(), description()],
};
