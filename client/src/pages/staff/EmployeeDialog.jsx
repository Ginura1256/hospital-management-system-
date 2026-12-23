import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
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
import { departmentsApi, employeesApi } from "../../api/resources";
import { apiMessage, applyServerErrors } from "../../api/client";
import { today } from "../../utils/dates";

const FIELDS = ["firstName", "lastName", "jobTitle", "department", "phone", "email", "joinDate"];

const EMPTY = {
  firstName: "",
  lastName: "",
  jobTitle: "",
  department: "",
  phone: "",
  email: "",
  joinDate: "",
};

function toForm(employee) {
  if (!employee) return { ...EMPTY, joinDate: today() };
  return {
    firstName: employee.firstName || "",
    lastName: employee.lastName || "",
    jobTitle: employee.jobTitle || "",
    department: employee.department?._id || "",
    phone: employee.phone || "",
    email: employee.email || "",
    joinDate: employee.joinDate || "",
  };
}

export default function EmployeeDialog({ open, employee, onClose, onSaved }) {
  const isEdit = Boolean(employee);
  const [error, setError] = useState("");
  const [departments, setDepartments] = useState([]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: EMPTY });

  useEffect(() => {
    if (!open) return;
    setError("");
    reset(toForm(employee));

    departmentsApi
      .list({ limit: 100 })
      .then((res) => setDepartments(res.items))
      .catch(() => setDepartments([]));
  }, [open, employee, reset]);

  const onSubmit = async (values) => {
    setError("");
    // The login link is not part of this form, so it is never sent: an edit
    // leaves an existing link exactly as it was.
    const body = Object.fromEntries(FIELDS.map((f) => [f, values[f]]));
    try {
      if (isEdit) await employeesApi.update(employee._id, body);
      else await employeesApi.create(body);
      onSaved();
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, FIELDS)) {
        setError(apiMessage(err, "Could not save the employee"));
      }
    }
  };

  const text = (name, label, rules, props = {}) => (
    <TextField
      label={label}
      fullWidth
      {...register(name, rules)}
      error={Boolean(errors[name])}
      helperText={errors[name]?.message}
      {...props}
    />
  );

  return (
    <Dialog open={open} onClose={isSubmitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>{isEdit ? `Edit ${employee.employeeId}` : "Add employee"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              {text(
                "firstName",
                "First name",
                {
                  required: "First name is required",
                  maxLength: { value: 60, message: "First name is too long" },
                  validate: (v) => v.trim() !== "" || "First name is required",
                },
                { autoFocus: true, required: true }
              )}
              {text(
                "lastName",
                "Last name",
                {
                  required: "Last name is required",
                  maxLength: { value: 60, message: "Last name is too long" },
                  validate: (v) => v.trim() !== "" || "Last name is required",
                },
                { required: true }
              )}
            </Stack>

            {text(
              "jobTitle",
              "Job title",
              {
                required: "Job title is required",
                maxLength: { value: 80, message: "Job title is too long" },
                validate: (v) => v.trim() !== "" || "Job title is required",
              },
              { required: true }
            )}

            <Controller
              name="department"
              control={control}
              render={({ field }) => (
                <TextField
                  select
                  label="Department"
                  fullWidth
                  {...field}
                  error={Boolean(errors.department)}
                  helperText={errors.department?.message || "Optional. Non-clinical staff have none."}
                >
                  <MenuItem value="">None</MenuItem>
                  {departments.map((d) => (
                    <MenuItem key={d._id} value={d._id}>
                      {d.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              {text("phone", "Phone", {
                maxLength: { value: 20, message: "Phone is too long" },
                pattern: { value: /^[0-9+()\-\s]*$/, message: "Digits, spaces and + ( ) - only" },
              })}
              {text("email", "Email", {
                maxLength: { value: 120, message: "Email is too long" },
                pattern: { value: /^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email" },
              }, { type: "email" })}
            </Stack>

            {text(
              "joinDate",
              "Join date",
              {
                required: "Join date is required",
                validate: (v) => v <= today() || "Join date cannot be in the future",
              },
              { type: "date", required: true, InputLabelProps: { shrink: true }, inputProps: { max: today() } }
            )}

            {isEdit && employee.user && (
              <Typography variant="body2" color="text.secondary">
                Linked login: {employee.user.name} ({employee.user.role})
              </Typography>
            )}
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
