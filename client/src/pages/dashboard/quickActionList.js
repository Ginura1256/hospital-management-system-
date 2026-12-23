import { can, canWrite } from "../../config/permissions";
import { canOpen } from "../../config/routeAccess";
import { today } from "../../utils/dates";

// The quick actions, as data. Kept apart from the component (which only adds
// icons and buttons) so the rules can be checked without a browser.
//
// Each action states the permission it needs, not just whether its page can
// be opened: admin can open Billing but cannot raise an invoice, so "Create
// invoice" must not be offered to admin even though the page would load.
// `?action=` asks the page to open its dialog straight away.
const ACTIONS = [
  { label: "Register patient", icon: "personAdd", to: () => "/patients/new", allowed: (r) => canWrite(r, "patients") },
  { label: "Book appointment", icon: "book", to: () => "/appointments?action=book", allowed: (r) => canWrite(r, "appointments") },
  { label: "Create invoice", icon: "invoice", to: () => "/billing?action=create", allowed: (r) => can(r, "invoices", "create") },
  // For roles that read appointments but cannot book them (doctor, nurse).
  { label: "Today's appointments", icon: "appointments", to: () => `/appointments?date=${today()}`, allowed: (r) => !canWrite(r, "appointments") },
  { label: "Lab worklist", icon: "lab", to: () => "/lab/worklist", allowed: (r) => can(r, "labRequests", "process") },
  { label: "Prescription queue", icon: "pharmacy", to: () => "/pharmacy/queue", allowed: (r) => r === "pharmacist" },
  { label: "Medicines", icon: "medicines", to: () => "/pharmacy/medicines", allowed: (r) => r === "pharmacist" },
  { label: "Patients", icon: "patients", to: () => "/patients", allowed: (r) => r === "doctor" },
  { label: "Revenue report", icon: "report", to: () => `/reports?tab=revenue&from=${today()}&to=${today()}`, allowed: (r) => can(r, "reports", "revenue") },
];

// Both checks: the action's own permission, and that its page opens for this
// role, so a button can never lead to "Not allowed".
export function actionsFor(role) {
  return ACTIONS.map((a) => ({ label: a.label, icon: a.icon, href: a.to() })).filter(
    (a, i) => ACTIONS[i].allowed(role) && canOpen(role, a.href)
  );
}
