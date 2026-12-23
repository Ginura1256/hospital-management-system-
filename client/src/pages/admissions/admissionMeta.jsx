import { Chip } from "@mui/material";

export const ADMISSION_STATUS_META = {
  requested: { label: "Waiting for a bed", color: "warning" },
  admitted: { label: "Admitted", color: "info" },
  discharge_ordered: { label: "Discharge ordered", color: "secondary" },
  discharged: { label: "Discharged", color: "success" },
  cancelled: { label: "Cancelled", color: "default" },
};

// The list tabs, in the order a patient moves through them.
export const ADMISSION_TABS = ["requested", "admitted", "discharge_ordered", "discharged", "cancelled"];

export const WARD_TYPE_LABELS = {
  general: "General",
  icu: "Intensive care",
  paediatric: "Paediatric",
  maternity: "Maternity",
  surgical: "Surgical",
  private: "Private",
};

export function AdmissionStatusChip({ status, size = "small" }) {
  const meta = ADMISSION_STATUS_META[status] || { label: status, color: "default" };
  return <Chip size={size} color={meta.color} label={meta.label} variant={status === "cancelled" ? "outlined" : "filled"} />;
}

export const personName = (p) => (p ? `${p.firstName || ""} ${p.lastName || ""}`.trim() : "Unknown patient");

// "since 21 Dec 15:00", in the clinic's zone.
export function formatInstant(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
