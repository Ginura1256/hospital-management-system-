const Bed = require("../models/Bed");
const Ward = require("../models/Ward");
const Admission = require("../models/Admission");
const ApiError = require("../utils/ApiError");
const { createCrudService } = require("./crudService");
const { ADMISSION_LIMITS } = require("../constants/admission");

// ward is set once at creation: moving a bed to another ward would quietly
// move any patient in it, so it is not an editable field.
const CREATE_ALLOWED = ["ward", "label", "outOfService"];
const UPDATE_ALLOWED = ["label", "outOfService"];

const base = createCrudService({
  model: Bed,
  allowedFields: { create: CREATE_ALLOWED, update: UPDATE_ALLOWED },
  searchFields: ["label"],
  populate: [{ path: "ward", select: "name type" }],
  defaultSort: { label: 1 },
  label: "Bed",
});

async function isOccupied(bedId) {
  return (await Admission.countDocuments({ currentBed: bedId, holdsBed: true })) > 0;
}

async function create(body) {
  const fields = base.pick(body, CREATE_ALLOWED);

  const ward = await Ward.findOne({ _id: fields.ward, active: true });
  if (!ward) throw ApiError.badRequest("Ward not found or inactive");

  const count = await Bed.countDocuments({ ward: ward._id, active: true });
  if (count >= ADMISSION_LIMITS.MAX_BEDS_PER_WARD) {
    throw ApiError.badRequest(`A ward can have at most ${ADMISSION_LIMITS.MAX_BEDS_PER_WARD} beds`);
  }

  try {
    const bed = await Bed.create(fields);
    return base.getById(bed._id);
  } catch (err) {
    if (err.code === 11000) throw ApiError.conflict(`${ward.name} already has a bed labelled ${fields.label}`);
    throw err;
  }
}

async function update(id, body) {
  const fields = base.pick(body, UPDATE_ALLOWED);

  // An occupied bed cannot be taken out of service under the patient.
  if (fields.outOfService === true && (await isOccupied(id))) {
    throw ApiError.badRequest("A patient is in this bed. Transfer or discharge them first.");
  }

  try {
    return await base.update(id, fields);
  } catch (err) {
    if (err.code === 11000) throw ApiError.conflict("That ward already has a bed with this label");
    throw err;
  }
}

async function deactivate(id) {
  if (await isOccupied(id)) {
    throw ApiError.badRequest("A patient is in this bed. Transfer or discharge them first.");
  }
  return base.deactivate(id);
}

module.exports = { ...base, create, update, deactivate, isOccupied };
