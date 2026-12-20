const Doctor = require("../models/Doctor");
const User = require("../models/User");
const Department = require("../models/Department");
const ApiError = require("../utils/ApiError");
const { ROLES } = require("../constants/roles");
const { createCrudService } = require("./crudService");

const ALLOWED = [
  "user",
  "department",
  "specialization",
  "consultationFee",
  "availability",
  "slotMinutes",
];

const POPULATE = [
  { path: "user", select: "name username role active" },
  { path: "department", select: "name" },
];

const base = createCrudService({
  model: Doctor,
  allowedFields: { create: ALLOWED, update: ALLOWED.filter((f) => f !== "user") },
  searchFields: ["specialization"],
  populate: POPULATE,
  defaultSort: { createdAt: -1 },
  label: "Doctor",
});

// A doctor profile is only meaningful against a user who actually holds the
// doctor role, so the reference is checked rather than trusted.
async function assertReferences({ user, department }) {
  if (user) {
    const found = await User.findById(user);
    if (!found) throw ApiError.badRequest("User not found");
    if (found.role !== ROLES.DOCTOR) {
      throw ApiError.badRequest("Selected user does not have the doctor role");
    }
    if (await Doctor.exists({ user })) {
      throw ApiError.conflict("This user already has a doctor profile");
    }
  }

  if (department && !(await Department.exists({ _id: department }))) {
    throw ApiError.badRequest("Department not found");
  }
}

async function create(body) {
  await assertReferences(body);
  const doc = await base.create(body);
  return doc.populate(POPULATE);
}

async function update(id, body) {
  await assertReferences({ department: body.department });
  return base.update(id, body);
}

module.exports = { ...base, create, update, POPULATE, ALLOWED };
