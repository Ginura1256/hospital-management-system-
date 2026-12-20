const { createCrudRouter } = require("./crudRouter");
const service = require("../services/doctor.service");
const validators = require("../validators/doctor.validator");

const { router } = createCrudRouter({
  resource: "doctors",
  label: "Doctor",
  service,
  validators,
  buildQuery: (req) => ({
    ...req.query,
    filters: { ...(req.query.department && { department: req.query.department }) },
  }),
});

module.exports = router;
