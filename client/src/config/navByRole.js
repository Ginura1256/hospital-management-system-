import DashboardIcon from "@mui/icons-material/Dashboard";
import ApartmentIcon from "@mui/icons-material/Apartment";
import MedicalServicesIcon from "@mui/icons-material/MedicalServices";
import PeopleIcon from "@mui/icons-material/People";
import EventNoteIcon from "@mui/icons-material/EventNote";
import ScienceIcon from "@mui/icons-material/Science";
import BiotechIcon from "@mui/icons-material/Biotech";
import LocalPharmacyIcon from "@mui/icons-material/LocalPharmacy";
import InventoryIcon from "@mui/icons-material/Inventory2";
import ReceiptIcon from "@mui/icons-material/ReceiptLong";
import AssessmentIcon from "@mui/icons-material/Assessment";
import BadgeIcon from "@mui/icons-material/Badge";
import HistoryIcon from "@mui/icons-material/History";
import HotelIcon from "@mui/icons-material/Hotel";
import BedIcon from "@mui/icons-material/SingleBed";
import { can, canRead, canWrite, reportsFor } from "./permissions";

// Menu items are derived from the same matrix the server enforces, so the sidebar
// cannot drift from the API. Departments is admin-only because a read-only
// department list has nothing useful on it for other roles.
const ITEMS = [
  { label: "Dashboard", to: "/dashboard", icon: DashboardIcon, show: () => true },
  {
    label: "Patients",
    to: "/patients",
    icon: PeopleIcon,
    show: (role) => canRead(role, "patients"),
  },
  {
    label: "Appointments",
    to: "/appointments",
    icon: EventNoteIcon,
    show: (role) => canRead(role, "appointments"),
  },
  {
    label: "Doctors",
    to: "/doctors",
    icon: MedicalServicesIcon,
    show: (role) => canRead(role, "doctors"),
  },
  {
    label: "Admissions",
    to: "/admissions",
    icon: HotelIcon,
    show: (role) => canRead(role, "admissions"),
  },
  {
    label: "Lab Worklist",
    to: "/lab/worklist",
    icon: BiotechIcon,
    // The bench works the list; a doctor follows their own orders from the
    // consultation screen, so this entry is for lab and admin only.
    show: (role) => can(role, "labRequests", "process") || role === "admin",
  },
  {
    label: "Lab Tests",
    to: "/lab/catalogue",
    icon: ScienceIcon,
    show: (role) => can(role, "labTests", "write"),
  },
  {
    label: "Prescriptions",
    to: "/pharmacy/queue",
    icon: LocalPharmacyIcon,
    show: (role) => can(role, "pharmacy", "read"),
  },
  {
    label: "Medicines",
    to: "/pharmacy/medicines",
    icon: InventoryIcon,
    show: (role) => can(role, "medicines", "read"),
  },
  {
    label: "Billing",
    to: "/billing",
    icon: ReceiptIcon,
    show: (role) => canRead(role, "invoices"),
  },
  {
    label: "Reports",
    to: "/reports",
    icon: AssessmentIcon,
    // Shown if the role may open at least one of the three reports.
    show: (role) => reportsFor(role).length > 0,
  },
  {
    label: "Departments",
    to: "/departments",
    icon: ApartmentIcon,
    show: (role) => canWrite(role, "departments"),
  },
  {
    label: "Wards & Beds",
    to: "/wards",
    icon: BedIcon,
    show: (role) => canWrite(role, "wards"),
  },
  {
    label: "Staff",
    to: "/staff",
    icon: BadgeIcon,
    show: (role) => canRead(role, "employees"),
  },
  {
    label: "Audit Log",
    to: "/audit",
    icon: HistoryIcon,
    show: (role) => canRead(role, "auditLogs"),
  },
];

export function navForRole(role) {
  return ITEMS.filter((item) => item.show(role));
}

export const ROLE_LABELS = {
  admin: "Administrator",
  doctor: "Doctor",
  nurse: "Nurse",
  receptionist: "Receptionist",
  lab: "Lab Technician",
  pharmacist: "Pharmacist",
  accountant: "Accountant",
};
