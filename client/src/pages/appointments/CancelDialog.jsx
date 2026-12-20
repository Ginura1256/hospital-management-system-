import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from "@mui/material";
import { appointmentsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { formatDate } from "../../utils/dates";

export default function CancelDialog({ open, appointment, onClose, onSaved }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError("");
  }, [open]);

  if (!appointment) return null;

  const submit = async () => {
    setError("");
    setSaving(true);
    try {
      await appointmentsApi.cancel(appointment._id, reason.trim());
      onSaved();
    } catch (err) {
      setError(apiMessage(err, "Could not cancel the appointment"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Cancel Appointment</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <DialogContentText>
            {appointment.patient?.firstName} {appointment.patient?.lastName} with{" "}
            {appointment.doctor?.user?.name} on {formatDate(appointment.date)} at{" "}
            {appointment.startTime}. The slot becomes available again.
          </DialogContentText>

          {error && <Alert severity="error">{error}</Alert>}

          <TextField
            label="Reason for cancellation"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            multiline
            minRows={2}
            fullWidth
            required
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Keep appointment
        </Button>
        <Button
          onClick={submit}
          color="error"
          variant="contained"
          disabled={!reason.trim() || saving}
        >
          {saving ? "Cancelling..." : "Cancel appointment"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
