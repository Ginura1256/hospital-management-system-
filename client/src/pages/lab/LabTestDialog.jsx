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
} from "@mui/material";
import { labTestsApi } from "../../api/resources";
import { apiMessage, applyServerErrors } from "../../api/client";

const SAMPLE_TYPES = ["blood", "urine", "stool", "swab", "sputum", "tissue", "other"];

const EMPTY = { name: "", code: "", price: "", sampleType: "blood", referenceRange: "" };

export default function LabTestDialog({ open, test, onClose, onSaved }) {
  const isEdit = Boolean(test);
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    setError: setFieldError,
    getValues,
  } = useForm({ defaultValues: EMPTY });

  useEffect(() => {
    if (!open) return;
    setError("");
    reset(
      test
        ? {
            name: test.name || "",
            code: test.code || "",
            price: test.price ?? "",
            sampleType: test.sampleType || "blood",
            referenceRange: test.referenceRange || "",
          }
        : EMPTY
    );
  }, [open, test, reset]);

  const onSubmit = async (values) => {
    setError("");
    const payload = { ...values, price: Number(values.price) };
    try {
      if (isEdit) await labTestsApi.update(test._id, payload);
      else await labTestsApi.create(payload);
      onSaved();
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, Object.keys(getValues()))) {
        setError(apiMessage(err, "Could not save the test"));
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>{isEdit ? "Edit Test" : "Add Test"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}

            <TextField
              label="Test name"
              fullWidth
              {...register("name", { required: "Test name is required" })}
              error={Boolean(errors.name)}
              helperText={errors.name?.message}
            />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label="Code"
                fullWidth
                {...register("code", {
                  required: "Code is required",
                  pattern: {
                    value: /^[A-Za-z0-9-]+$/,
                    message: "Letters, numbers and hyphens only",
                  },
                })}
                error={Boolean(errors.code)}
                helperText={errors.code?.message || "Must be unique, e.g. FBC"}
              />
              <TextField
                label="Price (Rs.)"
                type="number"
                fullWidth
                {...register("price", {
                  required: "Price is required",
                  min: { value: 0, message: "Price cannot be negative" },
                })}
                error={Boolean(errors.price)}
                helperText={errors.price?.message}
              />
            </Stack>

            <TextField select label="Sample type" defaultValue="blood" fullWidth {...register("sampleType")}>
              {SAMPLE_TYPES.map((s) => (
                <MenuItem key={s} value={s} sx={{ textTransform: "capitalize" }}>
                  {s}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="Reference range"
              fullWidth
              placeholder="e.g. 70-100 mg/dL"
              {...register("referenceRange")}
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
