import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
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
import { departmentsApi } from "../../api/resources";
import { apiMessage, applyServerErrors } from "../../api/client";

export default function DepartmentDialog({ open, department, onClose, onSaved }) {
  const isEdit = Boolean(department);
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    setError: setFieldError,
    getValues,
  } = useForm({ defaultValues: { name: "", description: "" } });

  useEffect(() => {
    if (open) {
      setError("");
      reset({ name: department?.name || "", description: department?.description || "" });
    }
  }, [open, department, reset]);

  const onSubmit = async (values) => {
    setError("");
    try {
      if (isEdit) await departmentsApi.update(department._id, values);
      else await departmentsApi.create(values);
      onSaved();
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, Object.keys(getValues()))) {
        setError(apiMessage(err, "Could not save department"));
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>{isEdit ? "Edit Department" : "Add Department"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Name"
              fullWidth
              autoFocus
              {...register("name", {
                required: "Name is required",
                maxLength: { value: 100, message: "Name is too long" },
              })}
              error={Boolean(errors.name)}
              helperText={errors.name?.message}
            />
            <TextField
              label="Description"
              fullWidth
              multiline
              rows={3}
              {...register("description", {
                maxLength: { value: 500, message: "Description is too long" },
              })}
              error={Boolean(errors.description)}
              helperText={errors.description?.message}
            />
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
