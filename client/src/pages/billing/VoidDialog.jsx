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
} from "@mui/material";
import { invoicesApi } from "../../api/resources";
import { apiMessage } from "../../api/client";

export default function VoidDialog({ open, invoice, onClose, onSaved }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError("");
  }, [open]);

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      onSaved(await invoicesApi.void(invoice._id, reason.trim()));
    } catch (err) {
      setError(apiMessage(err, "Could not void the invoice"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Void invoice {invoice?.invoiceNo}?</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Alert severity="warning">
            Voiding cannot be undone. The invoice stays on the list as a record of what was
            cancelled, and nothing further can be charged or paid against it.
          </Alert>

          {error && <Alert severity="error">{error}</Alert>}

          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            autoFocus
            multiline
            minRows={2}
            placeholder="Raised in error, duplicate of another invoice…"
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Keep invoice
        </Button>
        <Button color="error" variant="contained" onClick={submit} disabled={!reason.trim() || saving}>
          {saving ? "Voiding…" : "Void invoice"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
