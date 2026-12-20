import { useState } from "react";
import { Button, Divider, ListItemText, Menu, MenuItem } from "@mui/material";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";

// One dropdown per row. Which entries it holds depends on the appointment's
// status and the caller's role, so a row never offers a move the server would
// reject. Rows with nothing to offer keep a disabled control so the column
// stays aligned.
export default function AppointmentRowActions({
  row,
  mayWrite,
  mayComplete,
  mayConsult,
  mayRecordVitals,
  onCheckIn,
  onComplete,
  onNoShow,
  onReschedule,
  onCancel,
  onStartConsultation,
}) {
  const [anchor, setAnchor] = useState(null);

  const open = (e) => {
    e.stopPropagation();
    setAnchor(e.currentTarget);
  };
  const close = () => setAnchor(null);

  const pick = (fn) => () => {
    close();
    fn();
  };

  const isOpenStatus = ["scheduled", "checked_in"].includes(row.status);
  const actions = [];

  if (mayWrite && row.status === "scheduled") {
    actions.push({ label: "Check in", onClick: onCheckIn });
  }

  // For a doctor, documenting the visit is what completes it: finalising the
  // consultation moves the appointment to completed. "Mark completed" is not
  // offered to them, because using it would leave the visit undocumented and
  // the record could then never be created.
  if (mayConsult && row.status === "checked_in") {
    actions.push({ label: "Start consultation", onClick: onStartConsultation });
  }

  // Same destination, different wording: a nurse opens the consultation to
  // record observations, not to write it up.
  if (mayRecordVitals && row.status === "checked_in") {
    actions.push({ label: "Record vitals", onClick: onStartConsultation });
  }
  if (mayComplete && row.status === "checked_in") {
    actions.push({ label: "Mark completed", onClick: onComplete });
  }

  if (mayWrite && row.status === "scheduled") {
    actions.push({ label: "Mark no show", onClick: onNoShow });
  }
  if (mayWrite && isOpenStatus) {
    actions.push({ label: "Reschedule", onClick: onReschedule });
    actions.push({ label: "Cancel appointment", onClick: onCancel, danger: true });
  }

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color="inherit"
        endIcon={<ArrowDropDownIcon />}
        onClick={open}
        disabled={actions.length === 0}
        sx={{ textTransform: "none", minWidth: 110, justifyContent: "space-between" }}
      >
        Actions
      </Button>

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {actions.map((action, index) =>
          [
            // Keeps the destructive entry from sitting flush against the rest.
            action.danger && index > 0 ? <Divider key={`${action.label}-divider`} /> : null,
            <MenuItem
              key={action.label}
              onClick={pick(action.onClick)}
              sx={action.danger ? { color: "error.main" } : undefined}
            >
              <ListItemText>{action.label}</ListItemText>
            </MenuItem>,
          ].filter(Boolean)
        )}
      </Menu>
    </>
  );
}
