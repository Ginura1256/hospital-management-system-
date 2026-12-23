const Ward = require("../models/Ward");
const Bed = require("../models/Bed");
const Admission = require("../models/Admission");
const ApiError = require("../utils/ApiError");
const { createCrudService } = require("./crudService");

const ALLOWED = ["name", "type", "department", "dailyRate"];

const base = createCrudService({
  model: Ward,
  allowedFields: { create: ALLOWED, update: ALLOWED },
  searchFields: ["name"],
  populate: [{ path: "department", select: "name" }],
  defaultSort: { name: 1 },
  label: "Ward",
});

function clean(body) {
  const fields = base.pick(body, ALLOWED);
  if (fields.department === "") fields.department = null;
  return fields;
}

async function create(body) {
  return Ward.create(clean(body));
}

async function update(id, body) {
  // A rate change applies to stays that start after it. Stays already under
  // way keep the rate they were admitted at (copied onto each stay).
  return base.update(id, clean(body));
}

// A ward with patients in it cannot be closed: they would be in a bed that no
// longer appears anywhere.
async function deactivate(id) {
  const occupied = await Admission.countDocuments({ currentWard: id, holdsBed: true });
  if (occupied > 0) {
    throw ApiError.badRequest(`This ward has ${occupied} patient(s) in it. Transfer or discharge them first.`);
  }
  const ward = await base.deactivate(id);
  // Its beds go with it, so none can be assigned through another route.
  await Bed.updateMany({ ward: id }, { active: false });
  return ward;
}

module.exports = { ...base, create, update, deactivate, ALLOWED };
