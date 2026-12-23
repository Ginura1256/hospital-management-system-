import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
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
import { labRequestsApi } from "../../api/resources";
import { apiMessage, applyServerErrors } from "../../api/client";

const FLAGS = [
  { value: "normal", label: "Normal" },
  { value: "abnormal", label: "Abnormal" },
  { value: "critical", label: "Critical" },
];

export default function ResultDialog({ open, request, onClose, onSaved }) {
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    setError: setFieldError,
    getValues,
  } = useForm({ defaultValues: { resultValue: "", resultUnit: "", flag: "normal", resultNotes: "" } });

  useEffect(() => {
    if (!open) return;
    setError("");
    reset({ resultValue: "", resultUnit: "", flag: "normal", resultNotes: "" });
  }, [open, reset]);

  if (!request) return null;

  const onSubmit = async (values) => {
    setError("");
    try {
      await labRequestsApi.result(request._id, values);
      onSaved();
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, Object.keys(getValues()))) {
        setError(apiMessage(err, "Could not save the result"));
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>Enter Result</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {request.test?.name} ({request.test?.code}) for {request.patient?.firstName}{" "}
              {request.patient?.lastName} - {request.patient?.patientId}
              {request.test?.referenceRange && (
                <>
                  <br />
                  Reference range: {request.test.referenceRange}
                </>
              )}
            </Typography>

            <Alert severity="warning">
              A result cannot be changed once saved. Check the value before confirming.
            </Alert>

            {error && <Alert severity="error">{error}</Alert>}

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label="Result value"
                fullWidth
                autoFocus
                {...register("resultValue", { required: "A result value is required" })}
                error={Boolean(errors.resultValue)}
                helperText={errors.resultValue?.message}
              />
              <TextField label="Unit" fullWidth placeholder="mg/dL" {...register("resultUnit")} />
            </Stack>

            <TextField select label="Flag" defaultValue="normal" fullWidth {...register("flag")}>
              {FLAGS.map((f) => (
                <MenuItem key={f.value} value={f.value}>
                  {f.label}
                </MenuItem>
              ))}
            </TextField>

            <TextField label="Notes" fullWidth multiline minRows={3} {...register("resultNotes")} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save result"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
