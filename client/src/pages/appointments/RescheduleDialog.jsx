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
import { appointmentsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import SlotPicker from "./SlotPicker";
import { formatDate, today } from "../../utils/dates";

export default function RescheduleDialog({ open, appointment, onClose, onSaved }) {
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !appointment) return;
    setError("");
    // Past appointments cannot be moved to their own date, so an appointment
    // that has already been and gone opens on today instead.
    setDate(appointment.date < today() ? today() : appointment.date);
    setStartTime("");
  }, [open, appointment]);

  if (!appointment) return null;

  const sameDay = date === appointment.date;

  const submit = async () => {
    setError("");
    setSaving(true);
    try {
      await appointmentsApi.reschedule(appointment._id, { date, startTime });
      onSaved();
    } catch (err) {
      setError(apiMessage(err, "Could not reschedule"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Reschedule Appointment</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}

          <Typography variant="body2" color="text.secondary">
            {appointment.patient?.firstName} {appointment.patient?.lastName} with{" "}
            {appointment.doctor?.user?.name}
            <br />
            Currently {formatDate(appointment.date)} at {appointment.startTime}
          </Typography>

          <TextField
            label="New date"
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setStartTime("");
            }}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today() } }}
            fullWidth
          />

          <Stack spacing={1}>
            <Typography variant="subtitle2">Available times</Typography>
            <SlotPicker
              doctorId={appointment.doctor?._id}
              date={date}
              value={startTime}
              onChange={setStartTime}
              excludeStart={sameDay ? appointment.startTime : undefined}
            />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={submit} variant="contained" disabled={!startTime || saving}>
          {saving ? "Moving..." : "Reschedule"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
