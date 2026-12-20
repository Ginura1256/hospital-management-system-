const { ROLES, ROLE_LIST } = require("./roles");

// Any authenticated staff member.
const ALL_STAFF = ROLE_LIST;

// The access matrix lives here only. Routers read it; nothing else defines who
// can do what. The client mirrors it for menus, but that copy is cosmetic.
const PERMISSIONS = Object.freeze({
  departments: {
    read: ALL_STAFF,
    write: [ROLES.ADMIN],
  },
  doctors: {
    read: ALL_STAFF,
    write: [ROLES.ADMIN],
  },
  patients: {
    read: ALL_STAFF,
    write: [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.NURSE],
  },
  appointments: {
    // A doctor reads only their own; the service narrows the query by their
    // profile id. lab, pharmacist and accountant are absent entirely, so
    // authorize() rejects them before any handler runs.
    read: [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.NURSE, ROLES.DOCTOR],
    write: [ROLES.ADMIN, ROLES.RECEPTIONIST],
    // Doctors may move a status, but only checked_in -> completed. The role is
    // allowed here; which transition they may make is enforced in the service.
    statusWrite: [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.DOCTOR],
    // Reading free slots is needed to book, and harmless to see otherwise.
    slots: [ROLES.ADMIN, ROLES.RECEPTIONIST, ROLES.NURSE, ROLES.DOCTOR],
  },
  medicalRecords: {
    // Deliberately wider than appointments: a doctor reads every patient's
    // records, not only their own patients', because continuity of care needs
    // the previous visit. Writing stays restricted to the owning doctor, which
    // the service enforces per record.
    read: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE],
    write: [ROLES.DOCTOR],
    // A nurse may record observations on a draft, nothing else.
    vitals: [ROLES.DOCTOR, ROLES.NURSE],
  },
  labTests: {
    // The catalogue is a price list; a doctor needs it to order.
    read: [ROLES.ADMIN, ROLES.LAB, ROLES.DOCTOR],
    write: [ROLES.ADMIN, ROLES.LAB],
  },
  labRequests: {
    read: [ROLES.ADMIN, ROLES.LAB, ROLES.DOCTOR],
    // Ordering belongs to the doctor who is seeing the patient.
    create: [ROLES.DOCTOR],
    // Collecting a sample and entering a result belong to the lab bench.
    process: [ROLES.LAB],
    cancel: [ROLES.DOCTOR],
  },
  medicines: {
    // A doctor reads the list to know what the pharmacy actually stocks.
    read: [ROLES.ADMIN, ROLES.PHARMACIST, ROLES.DOCTOR],
    write: [ROLES.ADMIN, ROLES.PHARMACIST],
  },
  pharmacy: {
    read: [ROLES.ADMIN, ROLES.PHARMACIST],
    dispense: [ROLES.ADMIN, ROLES.PHARMACIST],
  },
});

// Roles whose appointment access is limited to their own records.
const SELF_SCOPED_APPOINTMENT_ROLES = Object.freeze([ROLES.DOCTOR]);

// Transitions a doctor may perform on their own appointments.
const DOCTOR_ALLOWED_TRANSITIONS = Object.freeze(["completed"]);

// Expands a resource entry into the per-action role lists the CRUD router wants.
function actionsFor(resource) {
  const { read, write } = PERMISSIONS[resource];
  return {
    list: read,
    get: read,
    create: write,
    update: write,
    deactivate: write,
  };
}

module.exports = {
  PERMISSIONS,
  ALL_STAFF,
  actionsFor,
  SELF_SCOPED_APPOINTMENT_ROLES,
  DOCTOR_ALLOWED_TRANSITIONS,
};
