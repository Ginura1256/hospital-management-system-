const ROLES = Object.freeze({
  ADMIN: "admin",
  DOCTOR: "doctor",
  NURSE: "nurse",
  RECEPTIONIST: "receptionist",
  LAB: "lab",
  PHARMACIST: "pharmacist",
  ACCOUNTANT: "accountant",
});

const ROLE_LIST = Object.freeze(Object.values(ROLES));

module.exports = { ROLES, ROLE_LIST };
