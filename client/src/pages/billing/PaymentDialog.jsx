import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { invoicesApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { centsToRupeeInput, formatCents, rupeesToCents } from "../../utils/money";

const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank transfer" },
];

export default function PaymentDialog({ open, invoice, onClose, onSaved }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Settling in full is the common case, so the balance is the default. Typing
  // over it is how a part payment is taken.
  useEffect(() => {
    if (!open) return;
    setAmount(centsToRupeeInput(invoice?.balance));
    setMethod("cash");
    setReference("");
    setError("");
  }, [open, invoice?.balance]);

  const cents = rupeesToCents(amount);
  const invalid =
    !Number.isFinite(cents) || cents <= 0 || (invoice && cents > invoice.balance);

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await invoicesApi.addPayment(invoice._id, {
        amount: cents,
        method,
        reference: reference.trim(),
      });
      onSaved(res.data, res.payment);
    } catch (err) {
      setError(apiMessage(err, "Could not record the payment"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Record payment</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Outstanding balance {formatCents(invoice?.balance)}
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}

          <TextField
            label="Amount (Rs)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
            error={amount !== "" && invalid}
            helperText={
              amount !== "" && invalid
                ? "Enter an amount above zero and no more than the balance"
                : " "
            }
          />

          <TextField
            select
            label="Method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            {METHODS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="Reference"
            placeholder="Card slip, cheque or transfer number"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={invalid || saving}>
          {saving ? "Saving…" : "Record payment"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
