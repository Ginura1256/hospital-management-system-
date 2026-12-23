import { today } from "../../utils/dates";

// Where each dashboard card leads: the page behind its number, filtered so the
// list shows the same set the card counted. Keys come from the server
// (dashboard.service.js), never from label text, so renaming a label cannot
// break a link.
//
// A card with no entry here, or whose page the role cannot open, is not
// clickable. That check lives in StatCard, using the same route table as the
// router, so a card can never lead to "Not allowed".
export function linkForCard(key) {
  const day = today();
  const monthStart = `${day.slice(0, 8)}01`;

  switch (key) {
    case "totalPatients":
      return "/patients";
    case "appointmentsToday":
    case "myAppointmentsToday":
      return `/appointments?date=${day}`;
    case "checkedIn":
      return `/appointments?date=${day}&status=checked_in`;
    case "revenueToday":
      return `/reports?tab=revenue&from=${day}&to=${day}`;
    case "revenueMonth":
      return `/reports?tab=revenue&from=${monthStart}&to=${day}`;
    // "open" = unpaid or part paid: exactly the set these cards count.
    case "openInvoices":
    case "outstandingBalance":
      return "/billing?status=open";
    // Pending = requested + collected. The worklist shows both, one tab each.
    case "labPending":
    case "labUrgent":
      return "/lab/worklist";
    case "prescriptionsWaiting":
      return "/pharmacy/queue";
    case "lowStock":
    case "expiringSoon":
    case "expired":
      return "/pharmacy/medicines";
    case "admissionsWaiting":
      return "/admissions?status=requested";
    case "dischargesPending":
      return "/admissions?status=discharge_ordered";
    case "myInpatients":
      return "/admissions?status=admitted";
    // Occupancy is best seen on the bed board itself.
    case "bedsFree":
    case "bedsOccupied":
    case "inpatients":
      return "/admissions";
    // labResults: a doctor has no results page; the dashboard queue below the
    // cards is where they are shown.
    default:
      return null;
  }
}
