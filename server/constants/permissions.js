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
  invoices: {
    // Clinical roles are absent entirely: a doctor has no business reading what
    // a visit was billed, and billing staff have none reading the diagnosis.
    read: [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.RECEPTIONIST],
    // A receptionist raises the bill at the front desk and takes payment for it.
    create: [ROLES.ACCOUNTANT, ROLES.RECEPTIONIST],
    payment: [ROLES.ACCOUNTANT, ROLES.RECEPTIONIST],
    // Writing off money and cancelling a bill are the accounts department's,
    // not the front desk's. Admin is read-only across billing by design.
    discount: [ROLES.ACCOUNTANT],
    void: [ROLES.ACCOUNTANT],
    // Re-reading charges changes the amount owed, so it sits with create.
    sync: [ROLES.ACCOUNTANT, ROLES.RECEPTIONIST],
  },
  dashboard: {
    // Everyone has a dashboard; the service decides which cards exist for each
    // role, so a role never receives a figure it is not allowed to see.
    read: ALL_STAFF,
    // The revenue series is money, and only two roles see money.
    revenue: [ROLES.ADMIN, ROLES.ACCOUNTANT],
  },
  reports: {
    // One list per report, because the three are about different things:
    // the front desk reports on who came in, accounts reports on money.
    patients: [ROLES.ADMIN, ROLES.RECEPTIONIST],
    appointments: [ROLES.ADMIN, ROLES.RECEPTIONIST],
    revenue: [ROLES.ADMIN, ROLES.ACCOUNTANT],
  },
  employees: {
    // HR data: names, phone numbers, job titles. Admin only, both ways.
    read: [ROLES.ADMIN],
    write: [ROLES.ADMIN],
  },
  auditLogs: {
    // Read only, for everyone including admin. There is no write list because
    // there is no write endpoint: entries are created by the server itself.
    read: [ROLES.ADMIN],
  },
  // Wards and beds are reference data: everyone involved in admissions reads
  // them, only admin changes them.
  wards: {
    read: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST],
    write: [ROLES.ADMIN],
  },
  beds: {
    read: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST],
    write: [ROLES.ADMIN],
  },
  admissions: {
    // Admissions hold no clinical text, so the front desk may read them.
    // Lab, pharmacy and accounts have no part in bed management; accounts sees
    // the resulting charges on the invoice.
    read: [ROLES.ADMIN, ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST],
    // Clinical decisions belong to the doctor; which bed, to the front desk;
    // moving a patient between beds, to the ward.
    request: [ROLES.DOCTOR],
    admit: [ROLES.RECEPTIONIST],
    transfer: [ROLES.NURSE],
    orderDischarge: [ROLES.DOCTOR],
    discharge: [ROLES.NURSE, ROLES.RECEPTIONIST],
    // Withdrawing a request before a bed is given: the doctor who asked, or
    // the desk (patient declined, went elsewhere).
    cancel: [ROLES.DOCTOR, ROLES.RECEPTIONIST],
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
