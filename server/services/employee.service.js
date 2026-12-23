const Employee = require("../models/Employee");
const Department = require("../models/Department");
const User = require("../models/User");
const Counter = require("../models/Counter");
const ApiError = require("../utils/ApiError");
const { createCrudService } = require("./crudService");

const COUNTER_KEY = "employeeId";

// employeeId and active are absent on purpose: the first comes from the
// counter, the second only changes through deactivate.
const ALLOWED = ["firstName", "lastName", "jobTitle", "department", "phone", "email", "joinDate", "user"];

// The linked login is shown by name and role only. A username is half of a
// credential and the staff list has no use for it.
const POPULATE = [
  { path: "department", select: "name" },
  { path: "user", select: "name role active" },
];

const base = createCrudService({
  model: Employee,
  allowedFields: { create: ALLOWED, update: ALLOWED },
  searchFields: ["firstName", "lastName", "employeeId", "jobTitle", "email"],
  populate: POPULATE,
  defaultSort: { employeeId: 1 },
  label: "Employee",
});

async function nextEmployeeId() {
  const seq = await Counter.next(COUNTER_KEY);
  return `EMP-${String(seq).padStart(4, "0")}`;
}

// The references are checked before writing, so a bad id is a clear 400
// rather than an employee pointing at nothing.
async function checkReferences(fields, currentId = null) {
  if (fields.department) {
    const department = await Department.findOne({ _id: fields.department, active: true });
    if (!department) throw ApiError.badRequest("Department not found or inactive");
  }

  if (fields.user) {
    const user = await User.findById(fields.user);
    if (!user) throw ApiError.badRequest("User account not found");

    // The unique index would also refuse this, but with "Duplicate value for:
    // user". Checking first gives the admin a sentence they can act on.
    const taken = await Employee.findOne({
      user: fields.user,
      ...(currentId && { _id: { $ne: currentId } }),
    });
    if (taken) throw ApiError.conflict(`That login is already linked to ${taken.employeeId}`);
  }
}

// An empty string from a form means "none", not "the department called ''".
function normaliseRefs(fields) {
  const out = { ...fields };
  for (const key of ["department", "user"]) {
    if (out[key] === "") out[key] = null;
  }
  return out;
}

async function create(body) {
  const fields = normaliseRefs(base.pick(body, ALLOWED));
  await checkReferences(fields);

  const employee = await Employee.create({ ...fields, employeeId: await nextEmployeeId() });
  return base.getById(employee._id);
}

async function update(id, body) {
  const fields = normaliseRefs(base.pick(body, ALLOWED));
  await checkReferences(fields, id);
  return base.update(id, fields);
}

module.exports = { ...base, create, update, nextEmployeeId, COUNTER_KEY, ALLOWED };
