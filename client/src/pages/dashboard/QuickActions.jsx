import { Link as RouterLink } from "react-router-dom";
import { Button, Stack } from "@mui/material";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import EventNoteIcon from "@mui/icons-material/EventNote";
import BiotechIcon from "@mui/icons-material/Biotech";
import LocalPharmacyIcon from "@mui/icons-material/LocalPharmacy";
import AssessmentIcon from "@mui/icons-material/Assessment";
import PeopleIcon from "@mui/icons-material/People";
import Inventory2Icon from "@mui/icons-material/Inventory2";
import { actionsFor } from "./quickActionList";

const ICONS = {
  personAdd: PersonAddIcon,
  book: EventAvailableIcon,
  invoice: ReceiptLongIcon,
  appointments: EventNoteIcon,
  lab: BiotechIcon,
  pharmacy: LocalPharmacyIcon,
  medicines: Inventory2Icon,
  patients: PeopleIcon,
  report: AssessmentIcon,
};

// Which actions a role gets is decided in quickActionList.js; this only draws
// them. The first is the role's main task, so it is the filled button.
export default function QuickActions({ role }) {
  const actions = actionsFor(role);
  if (!actions.length) return null;

  return (
    // Phones: one full-width button per row, so they line up instead of
    // stacking at three different widths. Wider screens: side by side.
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ width: { xs: "100%", sm: "auto" } }}>
      {actions.map(({ label, href, icon }, i) => {
        const Icon = ICONS[icon];
        return (
          <Button
            key={label}
            component={RouterLink}
            to={href}
            variant={i === 0 ? "contained" : "outlined"}
            startIcon={Icon ? <Icon /> : undefined}
            sx={{ flex: { xs: "1 1 100%", sm: "0 0 auto" } }}
          >
            {label}
          </Button>
        );
      })}
    </Stack>
  );
}
