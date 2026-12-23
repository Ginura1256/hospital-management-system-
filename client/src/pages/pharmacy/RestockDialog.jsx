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
  Typography,
} from "@mui/material";
import { medicinesApi } from "../../api/resources";
import { apiMessage, applyServerErrors } from "../../api/client";

export default function RestockDialog({ open, medicine, onClose, onSaved }) {
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
    setError: setFieldError,
    getValues,
  } = useForm({ defaultValues: { quantity: "", batchNo: "", expiryDate: "" } });

  useEffect(() => {
    if (!open || !medicine) return;
    setError("");
    reset({ quantity: "", batchNo: medicine.batchNo || "", expiryDate: medicine.expiryDate || "" });
  }, [open, medicine, reset]);

  if (!medicine) return null;

  const added = Number(watch("quantity")) || 0;

  const onSubmit = async (values) => {
    setError("");
    try {
      await medicinesApi.restock(medicine._id, {
        quantity: Number(values.quantity),
        batchNo: values.batchNo,
        expiryDate: values.expiryDate,
      });
      onSaved();
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, Object.keys(getValues()))) {
        setError(apiMessage(err, "Could not restock"));
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogTitle>Restock {medicine.name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Current stock: {medicine.quantity} - expires {medicine.expiryDate}
            </Typography>

            {error && <Alert severity="error">{error}</Alert>}

            <TextField
              label="Quantity to add"
              type="number"
              fullWidth
              autoFocus
              {...register("quantity", {
                required: "Quantity is required",
                min: { value: 1, message: "Must be at least 1" },
              })}
              error={Boolean(errors.quantity)}
              helperText={
                errors.quantity?.message ||
                (added > 0 ? `New total: ${medicine.quantity + added}` : "Added to current stock")
              }
            />

            <TextField label="Batch number" fullWidth {...register("batchNo")} />

            <TextField
              label="Expiry date"
              type="date"
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
              {...register("expiryDate")}
              helperText="Update if the new batch expires on a different date"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? "Adding..." : "Add stock"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
