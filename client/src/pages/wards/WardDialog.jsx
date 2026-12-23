import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
} from "@mui/material";
import { departmentsApi, wardsApi } from "../../api/resources";
import { apiMessage, applyServerErrors } from "../../api/client";
import { WARD_TYPE_LABELS } from "../admissions/admissionMeta";

const FIELDS = ["name", "type", "department", "dailyRate"];

export default function WardDialog({ open, ward, onClose, onSaved }) {
  const isEdit = Boolean(ward);
  const [error, setError] = useState("");
  const [departments, setDepartments] = useState([]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { name: "", type: "general", department: "", dailyRate: "" } });

  useEffect(() => {
    if (!open) return;
    setError("");
    reset({
      name: ward?.name || "",
      type: ward?.type || "general",
      department: ward?.department?._id || "",
      dailyRate: ward ? String(ward.dailyRate) : "",
    });
    departmentsApi
      .list({ limit: 100 })
      .then((res) => setDepartments(res.items))
      .catch(() => setDepartments([]));
  }, [open, ward, reset]);

  const onSubmit = async (values) => {
    setError("");
    const body = { ...values, dailyRate: Number(values.dailyRate) };
    try {
      if (isEdit) await wardsApi.update(ward._id, body);
      else await wardsApi.create(body);
      onSaved();
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, FIELDS)) setError(apiMessage(err, "Could not save the ward"));
    }
  };

  return (
    <Dialog open={open} onClose={isSubmitting ? undefined : onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>{isEdit ? `Edit ${ward.name}` : "Add ward"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Name"
              autoFocus
              {...register("name", {
                required: "Ward name is required",
                maxLength: { value: 80, message: "Ward name is too long" },
                validate: (v) => v.trim() !== "" || "Ward name is required",
              })}
              error={Boolean(errors.name)}
              helperText={errors.name?.message}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <TextField select label="Type" fullWidth {...field}>
                    {Object.entries(WARD_TYPE_LABELS).map(([value, label]) => (
                      <MenuItem key={value} value={value}>
                        {label}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
              <Controller
                name="department"
                control={control}
                render={({ field }) => (
                  <TextField select label="Department" fullWidth {...field} helperText="Optional">
                    <MenuItem value="">None</MenuItem>
                    {departments.map((d) => (
                      <MenuItem key={d._id} value={d._id}>
                        {d.name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              />
            </Stack>
            <TextField
              label="Rate per night"
              InputProps={{ startAdornment: <InputAdornment position="start">Rs</InputAdornment> }}
              {...register("dailyRate", {
                required: "Rate per night is required",
                validate: (v) => {
                  const n = Number(v);
                  if (!Number.isFinite(n) || n < 0) return "Enter a rate of zero or more";
                  if (n > 1000000) return "Rate is too large";
                  return true;
                },
              })}
              error={Boolean(errors.dailyRate)}
              helperText={
                errors.dailyRate?.message ||
                (isEdit ? "A new rate applies to stays that start after this change. Patients already in a bed keep their rate." : " ")
              }
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
