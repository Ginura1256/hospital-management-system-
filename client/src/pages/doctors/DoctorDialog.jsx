import { useEffect, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import { doctorsApi } from "../../api/resources";
import { apiMessage, applyServerErrors } from "../../api/client";

const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const EMPTY = {
  department: "",
  specialization: "",
  consultationFee: "",
  slotMinutes: 30,
  availability: [],
};

export default function DoctorDialog({ open, doctor, departments, onClose, onSaved }) {
  const isEdit = Boolean(doctor);
  const [error, setError] = useState("");

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    setError: setFieldError,
    getValues,
  } = useForm({ defaultValues: EMPTY });

  const { fields, append, remove } = useFieldArray({ control, name: "availability" });

  useEffect(() => {
    if (!open) return;
    setError("");
    reset(
      doctor
        ? {
            department: doctor.department?._id || "",
            specialization: doctor.specialization || "",
            consultationFee: doctor.consultationFee ?? "",
            slotMinutes: doctor.slotMinutes ?? 30,
            availability: doctor.availability || [],
          }
        : EMPTY
    );
  }, [open, doctor, reset]);

  const onSubmit = async (values) => {
    setError("");
    const payload = {
      ...values,
      consultationFee: Number(values.consultationFee),
      slotMinutes: Number(values.slotMinutes),
    };

    try {
      await doctorsApi.update(doctor._id, payload);
      onSaved();
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, Object.keys(getValues()))) {
        setError(apiMessage(err, "Could not save doctor"));
      }
    }
  };

  // Creating a doctor profile needs a doctor-role user to attach to, which is an
  // admin user-management concern. Phase 2 edits the seeded profile only.
  if (open && !isEdit) {
    return (
      <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
        <DialogTitle>Add Doctor</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mt: 1 }}>
            A doctor profile must be linked to a user account that already has the doctor role.
            User creation arrives with staff management in Phase 7, so for now profiles come from
            the seed and can be edited here.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>Edit Doctor</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}

            <TextField label="Doctor" value={doctor?.user?.name || ""} fullWidth disabled />

            <TextField
              select
              label="Department"
              defaultValue=""
              fullWidth
              {...register("department", { required: "Department is required" })}
              error={Boolean(errors.department)}
              helperText={errors.department?.message}
            >
              {departments.map((d) => (
                <MenuItem key={d._id} value={d._id}>
                  {d.name}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="Specialization"
              fullWidth
              {...register("specialization", { required: "Specialization is required" })}
              error={Boolean(errors.specialization)}
              helperText={errors.specialization?.message}
            />

            <Stack direction="row" spacing={2}>
              <TextField
                label="Consultation Fee"
                type="number"
                fullWidth
                {...register("consultationFee", {
                  required: "Fee is required",
                  min: { value: 0, message: "Fee cannot be negative" },
                })}
                error={Boolean(errors.consultationFee)}
                helperText={errors.consultationFee?.message}
              />
              <TextField
                label="Slot (minutes)"
                type="number"
                fullWidth
                {...register("slotMinutes", {
                  min: { value: 5, message: "At least 5 minutes" },
                  max: { value: 240, message: "At most 240 minutes" },
                })}
                error={Boolean(errors.slotMinutes)}
                helperText={errors.slotMinutes?.message}
              />
            </Stack>

            <Divider />

            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="subtitle2">Weekly availability</Typography>
              <Button
                size="small"
                startIcon={<AddIcon />}
                onClick={() => append({ day: "monday", startTime: "09:00", endTime: "13:00" })}
              >
                Add slot
              </Button>
            </Stack>

            {fields.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                No availability set.
              </Typography>
            )}

            {fields.map((field, index) => (
              <Stack key={field.id} direction="row" spacing={1} alignItems="flex-start">
                <TextField
                  select
                  label="Day"
                  defaultValue={field.day}
                  sx={{ minWidth: 130 }}
                  {...register(`availability.${index}.day`, { required: true })}
                >
                  {WEEKDAYS.map((d) => (
                    <MenuItem key={d} value={d} sx={{ textTransform: "capitalize" }}>
                      {d}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Start"
                  type="time"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                  {...register(`availability.${index}.startTime`, { required: true })}
                />
                <TextField
                  label="End"
                  type="time"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                  {...register(`availability.${index}.endTime`, {
                    required: true,
                    validate: (value, values) =>
                      value > values.availability[index].startTime ||
                      "End must be after start",
                  })}
                  error={Boolean(errors.availability?.[index]?.endTime)}
                  helperText={errors.availability?.[index]?.endTime?.message}
                />
                <IconButton onClick={() => remove(index)} color="error" sx={{ mt: 1 }}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Stack>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
