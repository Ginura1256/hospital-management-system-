import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  Skeleton,
  Stack,
} from "@mui/material";
import { invoicesApi } from "../../api/resources";
import { apiMessage } from "../../api/client";

// The picker offers finalised visits that have no invoice yet. The list comes
// from the server, so a visit already billed by someone else is simply absent
// rather than offered and then rejected.
export default function CreateInvoiceDialog({ open, onClose, onCreated }) {
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    setSelected(null);
    setError("");
    setLoading(true);

    invoicesApi
      .billable()
      .then(setVisits)
      .catch((err) => setError(apiMessage(err, "Could not load visits")))
      .finally(() => setLoading(false));
  }, [open]);

  const submit = async () => {
    if (!selected) return;
    setSaving(true);
    setError("");
    try {
      const invoice = await invoicesApi.create(selected);
      onCreated(invoice);
    } catch (err) {
      setError(apiMessage(err, "Could not create the invoice"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Create invoice</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <DialogContentText>
            Pick a finished visit. The consultation fee, any laboratory tests and any
            medicines dispensed are added from the record automatically.
          </DialogContentText>

          {error && <Alert severity="error">{error}</Alert>}

          {loading && (
            <Stack spacing={1}>
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} variant="rounded" height={56} />
              ))}
            </Stack>
          )}

          {!loading && visits.length === 0 && !error && (
            <Alert severity="info">Every finished visit has already been invoiced.</Alert>
          )}

          {!loading && visits.length > 0 && (
            <List disablePadding>
              {visits.map((visit) => (
                <ListItemButton
                  key={visit._id}
                  selected={selected === visit._id}
                  onClick={() => setSelected(visit._id)}
                  divider
                >
                  <ListItemText
                    primary={`${visit.patient?.firstName || ""} ${visit.patient?.lastName || ""} · ${
                      visit.patient?.patientId || ""
                    }`}
                    secondary={`${visit.visitDate}${
                      visit.doctorName ? ` · ${visit.doctorName}` : ""
                    }`}
                  />
                </ListItemButton>
              ))}
            </List>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={!selected || saving}>
          {saving ? "Creating…" : "Create invoice"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
