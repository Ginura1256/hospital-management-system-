import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { medicinesApi, pharmacyApi } from "../../api/resources";
import { apiMessage } from "../../api/client";

export default function DispenseDialog({ open, record, line, onClose, onSaved }) {
  const [medicines, setMedicines] = useState([]);
  const [medicine, setMedicine] = useState(null);
  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setMedicine(null);
    setQuantity("");

    medicinesApi
      .list({ limit: 100 })
      .then((res) => setMedicines(res.items))
      .catch((err) => setError(apiMessage(err, "Could not load medicines")));
  }, [open]);

  // Suggest the medicine whose name best matches what the doctor wrote. The
  // prescription line is free text in this phase, so this is a hint only.
  useEffect(() => {
    if (!open || !line || !medicines.length || medicine) return;
    const wanted = (line.medicineName || "").toLowerCase();
    const guess = medicines.find(
      (m) =>
        m.name.toLowerCase() === wanted ||
        m.name.toLowerCase().includes(wanted) ||
        (m.genericName || "").toLowerCase().includes(wanted)
    );
    if (guess) setMedicine(guess);
  }, [open, line, medicines, medicine]);

  const problem = useMemo(() => {
    if (!medicine) return null;
    if (medicine.expired) return `${medicine.name} expired on ${medicine.expiryDate}.`;
    const qty = Number(quantity);
    if (qty && qty > medicine.quantity) {
      return `Only ${medicine.quantity} in stock.`;
    }
    return null;
  }, [medicine, quantity]);

  if (!record || !line) return null;

  const submit = async () => {
    setError("");
    setSaving(true);
    try {
      await pharmacyApi.dispense({
        medicalRecord: record._id,
        prescriptionLineId: line._id,
        medicine: medicine._id,
        quantity: Number(quantity),
      });
      onSaved();
    } catch (err) {
      setError(apiMessage(err, "Could not dispense"));
    } finally {
      setSaving(false);
    }
  };

  const ready = medicine && Number(quantity) > 0 && !problem;

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Dispense</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Alert severity="info" icon={false}>
            <Typography variant="subtitle2">{line.medicineName}</Typography>
            <Typography variant="body2">
              {[line.dose, line.frequency, line.durationDays && `${line.durationDays} days`]
                .filter(Boolean)
                .join(" - ") || "No dosing detail recorded"}
            </Typography>
            {line.instructions && (
              <Typography variant="body2">Instructions: {line.instructions}</Typography>
            )}
            <Typography variant="caption" color="text.secondary">
              For {record.patient?.firstName} {record.patient?.lastName} ({record.patient?.patientId})
            </Typography>
          </Alert>

          {error && <Alert severity="error">{error}</Alert>}

          <Autocomplete
            options={medicines}
            value={medicine}
            onChange={(_e, v) => setMedicine(v)}
            isOptionEqualToValue={(a, b) => a._id === b._id}
            getOptionLabel={(m) => [m.name, m.strength].filter(Boolean).join(" ")}
            getOptionDisabled={(m) => m.expired || m.quantity <= 0}
            renderOption={(props, m) => {
              const { key, ...rest } = props;
              return (
                <li key={key} {...rest}>
                  <Stack>
                    <Typography variant="body2">
                      {m.name} {m.strength}
                    </Typography>
                    <Typography variant="caption" color={m.expired ? "error" : "text.secondary"}>
                      Stock {m.quantity} - expires {m.expiryDate}
                      {m.expired && " - EXPIRED"}
                      {!m.expired && m.expiringSoon && " - expiring soon"}
                    </Typography>
                  </Stack>
                </li>
              );
            }}
            renderInput={(params) => (
              <TextField {...params} label="Medicine from stock" placeholder="Search stock" />
            )}
          />

          {medicine && (
            <Alert severity={medicine.expired ? "error" : medicine.expiringSoon ? "warning" : "success"}>
              {medicine.name} {medicine.strength} - stock {medicine.quantity} - expires{" "}
              {medicine.expiryDate} - Rs. {medicine.unitPrice} each
            </Alert>
          )}

          <TextField
            label="Quantity to dispense"
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            fullWidth
            error={Boolean(problem)}
            helperText={
              problem ||
              (medicine && Number(quantity) > 0
                ? `Total Rs. ${(medicine.unitPrice * Number(quantity)).toFixed(2)}`
                : " ")
            }
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={submit} variant="contained" disabled={!ready || saving}>
          {saving ? "Dispensing..." : "Dispense"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
