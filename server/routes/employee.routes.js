const { createCrudRouter } = require("./crudRouter");
const service = require("../services/employee.service");
const validators = require("../validators/employee.validator");

// Plain CRUD with soft delete, so the generic router is the right tool: it
// supplies auth, the admin-only matrix entry and the audit tags.
const { router } = createCrudRouter({
  resource: "employees",
  label: "Employee",
  service,
  validators,
});

module.exports = router;
