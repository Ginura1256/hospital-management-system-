import { useState } from "react";
import { Button, Divider, ListItemText, Menu, MenuItem } from "@mui/material";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import { can } from "../../config/permissions";

// Which steps a role may take, at which stage. Mirrors the server's rules,
// including the one the matrix alone cannot express: a doctor orders the
// discharge or withdraws the request only for their own patient.
export function actionsFor(row, user) {
  const role = user?.role;
  const isOwnDoctor = role === "doctor" && String(row.doctor?.user?._id) === String(user?._id);
  const inBed = row.status === "admitted" || row.status === "discharge_ordered";
  const list = [];

  if (row.status === "requested" && can(role, "admissions", "admit")) list.push({ key: "admit", label: "Admit to a bed" });
  if (inBed && can(role, "admissions", "transfer")) list.push({ key: "transfer", label: "Transfer bed" });
  if (row.status === "admitted" && can(role, "admissions", "orderDischarge") && isOwnDoctor) {
    list.push({ key: "orderDischarge", label: "Order discharge" });
  }
  if (row.status === "discharge_ordered" && can(role, "admissions", "discharge")) {
    list.push({ key: "discharge", label: "Complete discharge" });
  }
  if (row.status === "requested" && can(role, "admissions", "cancel") && (role !== "doctor" || isOwnDoctor)) {
    list.push({ key: "cancel", label: "Cancel request", danger: true });
  }
  return list;
}

// One dropdown per row; rows with nothing to offer keep a disabled control so
// the column stays aligned.
export default function AdmissionRowActions({ row, user, onAction }) {
  const [anchor, setAnchor] = useState(null);
  const actions = actionsFor(row, user);

  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color="inherit"
        endIcon={<ArrowDropDownIcon />}
        onClick={(e) => {
          e.stopPropagation();
          setAnchor(e.currentTarget);
        }}
        disabled={actions.length === 0}
        sx={{ textTransform: "none", minWidth: 110, justifyContent: "space-between" }}
      >
        Actions
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {actions.map((a, i) =>
          [
            a.danger && i > 0 ? <Divider key={`${a.key}-d`} /> : null,
            <MenuItem
              key={a.key}
              onClick={() => {
                setAnchor(null);
                onAction(a.key, row);
              }}
              sx={a.danger ? { color: "error.main" } : undefined}
            >
              <ListItemText>{a.label}</ListItemText>
            </MenuItem>,
          ].filter(Boolean)
        )}
      </Menu>
    </>
  );
}
