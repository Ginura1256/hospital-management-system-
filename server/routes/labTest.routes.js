const { createCrudRouter } = require("./crudRouter");
const service = require("../services/labTest.service");
const validators = require("../validators/lab.validator");

const { router } = createCrudRouter({
  resource: "labTests",
  label: "Lab test",
  service,
  validators: { create: validators.testCreate, update: validators.testUpdate },
});

module.exports = router;
