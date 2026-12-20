const { createCrudRouter } = require("./crudRouter");
const service = require("../services/patient.service");
const validators = require("../validators/patient.validator");

const { router } = createCrudRouter({
  resource: "patients",
  label: "Patient",
  service,
  validators,
});

module.exports = router;
