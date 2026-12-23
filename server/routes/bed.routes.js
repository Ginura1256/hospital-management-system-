const mongoose = require("mongoose");
const { createCrudRouter } = require("./crudRouter");
const service = require("../services/bed.service");
const validators = require("../validators/admission.validator");

const { router } = createCrudRouter({
  resource: "beds",
  label: "Bed",
  service,
  validators: { create: validators.bedCreate, update: validators.bedUpdate },
  // ?ward= lists one ward's beds. Only a valid id is passed on, so a query
  // operator can never reach the filter.
  buildQuery: (req) => ({
    ...req.query,
    filters: {
      ...(mongoose.isValidObjectId(req.query.ward) && { ward: req.query.ward }),
    },
  }),
});

module.exports = router;
