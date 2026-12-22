import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { invoicesApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { centsToRupeeInput, formatCents, rupeesToCents } from "../../utils/money";

export default function DiscountDialog({ open, invoice, onClose, onSaved }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setAmount(centsToRupeeInput(invoice?.discount?.amount || 0));
    setReason(invoice?.discount?.reason || "");
    setError("");
  }, [open, invoice?.discount?.amount, invoice?.discount?.reason]);

  const cents = rupeesToCents(amount);
  // Zero is allowed: it is how a discount entered by mistake is taken back off.
  const invalid =
    !Number.isFinite(cents) || cents < 0 || (invoice && cents > invoice.subtotal) || !reason.trim();

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      onSaved(await invoicesApi.discount(invoice._id, { amount: cents, reason: reason.trim() }));
    } catch (err) {
      setError(apiMessage(err, "Could not apply the discount"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Apply discount</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Subtotal {formatCents(invoice?.subtotal)}. A discount can only be set before any
            payment is taken, and the reason is kept on the invoice.
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}

          <TextField
            label="Discount (Rs)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
            error={amount !== "" && (!Number.isFinite(cents) || cents < 0 || cents > (invoice?.subtotal ?? 0))}
            helperText="Cannot exceed the subtotal. Set zero to remove a discount."
          />

          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            multiline
            minRows={2}
            placeholder="Staff concession, approved write-off, billing correction…"
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={invalid || saving}>
          {saving ? "Saving…" : "Apply discount"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
