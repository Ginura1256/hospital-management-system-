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
import { can, canRead, canWrite } from "./permissions";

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
    label: "Departments",
    to: "/departments",
    icon: ApartmentIcon,
    show: (role) => canWrite(role, "departments"),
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
