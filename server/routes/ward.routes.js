const { createCrudRouter } = require("./crudRouter");
const service = require("../services/ward.service");
const validators = require("../validators/admission.validator");

// Plain reference data with soft delete. The generic router supplies auth,
// the matrix (read: clinical and front-desk roles; write: admin) and audit tags.
const { router } = createCrudRouter({
  resource: "wards",
  label: "Ward",
  service,
  validators: { create: validators.wardCreate, update: validators.wardUpdate },
});

module.exports = router;
