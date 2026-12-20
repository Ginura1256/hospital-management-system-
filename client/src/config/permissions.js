// Mirrors server/constants/permissions.js. This copy decides what the UI offers;
// it is NOT access control. The server rejects anything this file gets wrong.
const ALL_STAFF = [
  "admin",
  "doctor",
  "nurse",
  "receptionist",
  "lab",
  "pharmacist",
  "accountant",
];

export const PERMISSIONS = {
  departments: { read: ALL_STAFF, write: ["admin"] },
  doctors: { read: ALL_STAFF, write: ["admin"] },
  patients: { read: ALL_STAFF, write: ["admin", "receptionist", "nurse"] },
};

export function canRead(role, resource) {
  return PERMISSIONS[resource]?.read.includes(role) ?? false;
}

export function canWrite(role, resource) {
  return PERMISSIONS[resource]?.write.includes(role) ?? false;
}
