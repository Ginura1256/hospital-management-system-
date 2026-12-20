import { Chip } from "@mui/material";

export const LAB_STATUS_META = {
  requested: { label: "Requested", color: "info" },
  sample_collected: { label: "Sample collected", color: "warning" },
  resulted: { label: "Resulted", color: "success" },
  cancelled: { label: "Cancelled", color: "default" },
};

export const LAB_STATUS_OPTIONS = Object.entries(LAB_STATUS_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

// Critical and abnormal must stand out; a result nobody notices is no result.
export const FLAG_META = {
  normal: { label: "Normal", color: "success" },
  abnormal: { label: "Abnormal", color: "warning" },
  critical: { label: "Critical", color: "error" },
};

export default function LabStatusChip({ status, size = "small" }) {
  const meta = LAB_STATUS_META[status] || { label: status, color: "default" };
  return <Chip label={meta.label} color={meta.color} size={size} />;
}

export function FlagChip({ flag, size = "small" }) {
  if (!flag) return null;
  const meta = FLAG_META[flag] || { label: flag, color: "default" };
  return <Chip label={meta.label} color={meta.color} size={size} variant="outlined" />;
}
