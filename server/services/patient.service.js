const Patient = require("../models/Patient");
const Counter = require("../models/Counter");
const { createCrudService } = require("./crudService");

const COUNTER_KEY = "patientId";

const ALLOWED = [
  "firstName",
  "lastName",
  "dob",
  "gender",
  "phone",
  "email",
  "address",
  "emergencyContact",
  "bloodGroup",
];

const base = createCrudService({
  model: Patient,
  allowedFields: { create: ALLOWED, update: ALLOWED },
  searchFields: ["firstName", "lastName", "patientId", "phone"],
  defaultSort: { createdAt: -1 },
  label: "Patient",
});

async function nextPatientId() {
  const seq = await Counter.next(COUNTER_KEY);
  return `PT-${String(seq).padStart(4, "0")}`;
}

// patientId is assigned here rather than in a pre-save hook: a rejected insert
// then leaves a gap in the sequence instead of reusing a number, which is the
// safe direction to fail.
async function create(body) {
  return Patient.create({
    ...base.pick(body, ALLOWED),
    patientId: await nextPatientId(),
  });
}

module.exports = { ...base, create, nextPatientId, COUNTER_KEY, ALLOWED };
