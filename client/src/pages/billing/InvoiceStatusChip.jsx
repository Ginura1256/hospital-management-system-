import { Chip } from "@mui/material";

export const INVOICE_STATUS_META = {
  unpaid: { label: "Unpaid", color: "error" },
  partial: { label: "Part paid", color: "warning" },
  paid: { label: "Paid", color: "success" },
  void: { label: "Void", color: "default" },
};

export const INVOICE_STATUS_OPTIONS = Object.entries(INVOICE_STATUS_META).map(
  ([value, meta]) => ({ value, label: meta.label })
);

export default function InvoiceStatusChip({ status, size = "small" }) {
  const meta = INVOICE_STATUS_META[status] || { label: status, color: "default" };
  // Void is outlined rather than filled: it is a state, not an outcome, and
  // should read as struck through rather than as another colour of money.
  return (
    <Chip
      label={meta.label}
      color={meta.color}
      size={size}
      variant={status === "void" ? "outlined" : "filled"}
    />
  );
}
