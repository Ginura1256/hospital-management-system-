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
import { medicinesApi } from "../../api/resources";
import { apiMessage, applyServerErrors } from "../../api/client";

const FORMS = [
  "tablet",
  "capsule",
  "syrup",
  "injection",
  "cream",
  "ointment",
  "drops",
  "inhaler",
  "other",
];

const EMPTY = {
  name: "",
  genericName: "",
  form: "tablet",
  strength: "",
  unitPrice: "",
  quantity: "",
  reorderLevel: 10,
  batchNo: "",
  expiryDate: "",
};

export default function MedicineDialog({ open, medicine, onClose, onSaved }) {
  const isEdit = Boolean(medicine);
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
      medicine
        ? {
            name: medicine.name || "",
            genericName: medicine.genericName || "",
            form: medicine.form || "tablet",
            strength: medicine.strength || "",
            unitPrice: medicine.unitPrice ?? "",
            quantity: medicine.quantity ?? "",
            reorderLevel: medicine.reorderLevel ?? 10,
            batchNo: medicine.batchNo || "",
            expiryDate: medicine.expiryDate || "",
          }
        : EMPTY
    );
  }, [open, medicine, reset]);

  const onSubmit = async (values) => {
    setError("");
    const payload = {
      name: values.name,
      genericName: values.genericName,
      form: values.form,
      strength: values.strength,
      unitPrice: Number(values.unitPrice),
      reorderLevel: Number(values.reorderLevel),
      batchNo: values.batchNo,
      expiryDate: values.expiryDate,
      // Stock is set once on creation. After that it moves only through
      // restock or a dispense, so it is omitted from the update payload.
      ...(isEdit ? {} : { quantity: Number(values.quantity) }),
    };

    try {
      if (isEdit) await medicinesApi.update(medicine._id, payload);
      else await medicinesApi.create(payload);
      onSaved();
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, Object.keys(getValues()))) {
        setError(apiMessage(err, "Could not save the medicine"));
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>{isEdit ? "Edit Medicine" : "Add Medicine"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}

            <TextField
              label="Name"
              fullWidth
              {...register("name", { required: "Name is required" })}
              error={Boolean(errors.name)}
              helperText={errors.name?.message}
            />

            <TextField label="Generic name" fullWidth {...register("genericName")} />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField select label="Form" defaultValue="tablet" fullWidth {...register("form")}>
                {FORMS.map((f) => (
                  <MenuItem key={f} value={f} sx={{ textTransform: "capitalize" }}>
                    {f}
                  </MenuItem>
                ))}
              </TextField>
              <TextField label="Strength" placeholder="500 mg" fullWidth {...register("strength")} />
            </Stack>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                label="Unit price (Rs.)"
                type="number"
                fullWidth
                {...register("unitPrice", {
                  required: "Unit price is required",
                  min: { value: 0, message: "Cannot be negative" },
                })}
                error={Boolean(errors.unitPrice)}
                helperText={errors.unitPrice?.message}
              />
              <TextField
                label="Reorder level"
                type="number"
                fullWidth
                {...register("reorderLevel", { min: { value: 0, message: "Cannot be negative" } })}
                error={Boolean(errors.reorderLevel)}
                helperText={errors.reorderLevel?.message || "Low-stock warning threshold"}
              />
            </Stack>

            {!isEdit && (
              <TextField
                label="Opening quantity"
                type="number"
                fullWidth
                {...register("quantity", {
                  required: "Quantity is required",
                  min: { value: 0, message: "Cannot be negative" },
                })}
                error={Boolean(errors.quantity)}
                helperText={errors.quantity?.message}
              />
            )}

            {isEdit && (
              <Alert severity="info">
                Stock is changed with Restock, not here, so every movement stays traceable.
              </Alert>
            )}

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField label="Batch number" fullWidth {...register("batchNo")} />
              <TextField
                label="Expiry date"
                type="date"
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
                {...register("expiryDate", { required: "Expiry date is required" })}
                error={Boolean(errors.expiryDate)}
                helperText={errors.expiryDate?.message}
              />
            </Stack>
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
