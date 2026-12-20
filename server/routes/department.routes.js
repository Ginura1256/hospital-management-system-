const Department = require("../models/Department");
const { createCrudRouter } = require("./crudRouter");
const validators = require("../validators/department.validator");

const FIELDS = ["name", "description"];

const { router } = createCrudRouter({
  resource: "departments",
  model: Department,
  label: "Department",
  allowedFields: { create: FIELDS, update: FIELDS },
  searchFields: ["name"],
  defaultSort: { name: 1 },
  validators,
});

module.exports = router;
