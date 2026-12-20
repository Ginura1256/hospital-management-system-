const LabTest = require("../models/LabTest");
const { createCrudService } = require("./crudService");

const ALLOWED = ["name", "code", "price", "sampleType", "referenceRange"];

const base = createCrudService({
  model: LabTest,
  allowedFields: { create: ALLOWED, update: ALLOWED },
  searchFields: ["name", "code"],
  defaultSort: { name: 1 },
  label: "Lab test",
});

module.exports = { ...base, ALLOWED };
