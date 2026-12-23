const { query } = require("express-validator");
const { AUDIT_ACTIONS, AUDIT_ENTITIES, AUDIT_OUTCOME_LIST } = require("../constants/audit");
const { DATE_PATTERN } = require("../constants/appointment");

const optional = (field) => query(field).optional({ values: "falsy" });

module.exports = {
  list: [
    optional("user").isMongoId().withMessage("Invalid user id"),
    optional("username").isString().trim().isLength({ max: 40 }).withMessage("Username is too long"),
    optional("action").isIn(AUDIT_ACTIONS).withMessage("Unknown action"),
    optional("entity").isIn(AUDIT_ENTITIES).withMessage("Unknown entity"),
    optional("outcome").isIn(AUDIT_OUTCOME_LIST).withMessage("Unknown outcome"),
    optional("from").matches(DATE_PATTERN).withMessage("From must be YYYY-MM-DD"),
    optional("to").matches(DATE_PATTERN).withMessage("To must be YYYY-MM-DD"),
  ],
};
