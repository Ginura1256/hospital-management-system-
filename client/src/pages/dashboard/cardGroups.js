import EventNoteIcon from "@mui/icons-material/EventNote";
import HotelIcon from "@mui/icons-material/Hotel";
import PaymentsIcon from "@mui/icons-material/Payments";
import BiotechIcon from "@mui/icons-material/Biotech";
import LocalPharmacyIcon from "@mui/icons-material/LocalPharmacy";
import InsightsIcon from "@mui/icons-material/Insights";

// Which section each dashboard card belongs to, by the stable key the server
// sends. Sections a role has no cards in are not shown, so every role sees
// only the parts of the hospital it works in.
export const CARD_GROUPS = [
  {
    id: "patients",
    title: "Patients & appointments",
    icon: EventNoteIcon,
    keys: ["totalPatients", "appointmentsToday", "myAppointmentsToday", "checkedIn"],
  },
  {
    id: "admissions",
    title: "Admissions",
    icon: HotelIcon,
    keys: ["bedsOccupied", "bedsFree", "inpatients", "myInpatients", "admissionsWaiting", "dischargesPending"],
  },
  {
    id: "finance",
    title: "Finance",
    icon: PaymentsIcon,
    keys: ["revenueToday", "revenueMonth", "outstandingBalance", "openInvoices"],
  },
  {
    id: "lab",
    title: "Laboratory",
    icon: BiotechIcon,
    keys: ["labPending", "labUrgent", "labResults"],
  },
  {
    id: "pharmacy",
    title: "Pharmacy",
    icon: LocalPharmacyIcon,
    keys: ["prescriptionsWaiting", "lowStock", "expiringSoon", "expired"],
  },
];

// Cards that mean "act on this" get a colour, but only when there is
// something to act on: an expired-stock card showing 0 stays plain.
const ALERT_TONES = {
  expired: "error",
  labUrgent: "error",
  lowStock: "warning",
  expiringSoon: "warning",
  admissionsWaiting: "warning",
};

export function toneFor(card) {
  const tone = ALERT_TONES[card.key];
  return tone && Number(card.value) > 0 ? tone : undefined;
}

// Splits the server's cards into the sections above, keeping the server's
// order within each. A card with a key no section lists still appears, in a
// final "Other" section, so a new server card can never silently vanish.
export function groupCards(cards) {
  const placed = new Set();
  const groups = CARD_GROUPS.map((group) => {
    const members = cards.filter((c) => group.keys.includes(c.key));
    members.forEach((c) => placed.add(c));
    return { ...group, cards: members };
  }).filter((g) => g.cards.length > 0);

  const rest = cards.filter((c) => !placed.has(c));
  if (rest.length) groups.push({ id: "other", title: "Other", icon: InsightsIcon, cards: rest });

  return groups;
}
