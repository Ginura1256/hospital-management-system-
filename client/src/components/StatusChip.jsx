import { Chip } from "@mui/material";

export const STATUS_META = {
  scheduled: { label: "Scheduled", color: "info" },
  checked_in: { label: "Checked in", color: "warning" },
  completed: { label: "Completed", color: "success" },
  cancelled: { label: "Cancelled", color: "default" },
  no_show: { label: "No show", color: "error" },
};

export const STATUS_OPTIONS = Object.entries(STATUS_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export default function StatusChip({ status, size = "small" }) {
  const meta = STATUS_META[status] || { label: status, color: "default" };
  return <Chip label={meta.label} color={meta.color} size={size} variant="filled" />;
}
