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
});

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

module.exports = { PERMISSIONS, ALL_STAFF, actionsFor };
