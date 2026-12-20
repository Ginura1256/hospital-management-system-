import { useEffect, useState } from "react";
import { Alert, Box, Chip, CircularProgress, Stack, Typography } from "@mui/material";
import { doctorsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";

// Slots always come from the server, never computed here: the same function
// that generates them also validates the booking, so the chips cannot offer a
// time the API would reject.
export default function SlotPicker({ doctorId, date, value, onChange, excludeStart }) {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!doctorId || !date) {
      setSlots([]);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    doctorsApi
      .slots(doctorId, date)
      .then((data) => {
        if (!cancelled) setSlots(data.slots || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(apiMessage(err, "Could not load slots"));
          setSlots([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // A slower earlier response must not overwrite a newer one.
    return () => {
      cancelled = true;
    };
  }, [doctorId, date]);

  if (!doctorId || !date) {
    return (
      <Typography variant="body2" color="text.secondary">
        Choose a doctor and a date to see available times.
      </Typography>
    );
  }

  if (loading) {
    return (
      <Stack direction="row" spacing={1} alignItems="center">
        <CircularProgress size={18} />
        <Typography variant="body2" color="text.secondary">
          Loading slots...
        </Typography>
      </Stack>
    );
  }

  if (error) return <Alert severity="error">{error}</Alert>;

  if (!slots.length) {
    return (
      <Alert severity="info">
        This doctor has no available times on {date}. They may not work that day, or the day may
        already be over.
      </Alert>
    );
  }

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
      {slots.map((slot) => {
        // When rescheduling, the appointment's current slot reads as booked.
        // It is still a valid choice for that appointment.
        const isOwn = excludeStart && slot.startTime === excludeStart;
        const disabled = slot.booked && !isOwn;

        return (
          <Chip
            key={slot.startTime}
            label={slot.startTime}
            clickable={!disabled}
            disabled={disabled}
            color={value === slot.startTime ? "primary" : "default"}
            variant={value === slot.startTime ? "filled" : "outlined"}
            onClick={disabled ? undefined : () => onChange(slot.startTime)}
          />
        );
      })}
    </Box>
  );
}
