import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { admissionsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { formatCents } from "../../utils/money";
import { WARD_TYPE_LABELS, personName } from "./admissionMeta";

// Picks a bed for a waiting request (admit) or a patient already in one
// (transfer). Only free, in-service beds are offered; the server checks again,
// and if someone else takes the bed first it says so and the list refreshes.
export default function BedDialog({ open, mode, admission, onClose, onDone }) {
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [wardId, setWardId] = useState("");
  const [bedId, setBedId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isTransfer = mode === "transfer";
  const currentBedId = admission?.currentBed?._id;

  const load = async (keepError = false) => {
    setLoading(true);
    if (!keepError) setError("");
    try {
      const board = await admissionsApi.bedBoard();
      setWards(board);
      // Start on the ward type the doctor asked for, if it has room.
      const free = (w) => w.beds.some((b) => !b.occupant && !b.outOfService);
      const preferred =
        board.find((w) => w.type === admission?.wardType && free(w)) || board.find(free) || board[0];
      setWardId((current) => (current && board.some((w) => w._id === current) ? current : preferred?._id || ""));
    } catch (err) {
      setError(apiMessage(err, "Could not load beds"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setWardId("");
    setBedId("");
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const ward = useMemo(() => wards.find((w) => w._id === wardId), [wards, wardId]);
  const freeBeds = useMemo(
    () => (ward ? ward.beds.filter((b) => !b.occupant && !b.outOfService && b._id !== currentBedId) : []),
    [ward, currentBedId]
  );

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const updated = isTransfer
        ? await admissionsApi.transfer(admission._id, bedId)
        : await admissionsApi.admit(admission._id, bedId);
      onDone(updated);
    } catch (err) {
      setError(apiMessage(err, isTransfer ? "Could not transfer" : "Could not admit"));
      // A 409 means someone else just took the bed: show the current state.
      if (err?.response?.status === 409) {
        setBedId("");
        load(true);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {isTransfer ? "Transfer" : "Admit"} {personName(admission?.patient)}
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {admission?.admissionNo}
            {admission?.wardType ? ` · doctor asked for: ${WARD_TYPE_LABELS[admission.wardType] || admission.wardType}` : ""}
            {admission?.urgency === "urgent" ? " · urgent" : ""}
            {isTransfer && admission?.currentBed ? ` · now in ${admission.currentWard?.name || ""} ${admission.currentBed.label}` : ""}
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}

          {loading ? (
            <Skeleton variant="rounded" height={120} />
          ) : (
            <>
              <TextField
                select
                label="Ward"
                value={wardId}
                onChange={(e) => {
                  setWardId(e.target.value);
                  setBedId("");
                }}
              >
                {wards.map((w) => (
                  <MenuItem key={w._id} value={w._id}>
                    {w.name} · {w.totals.free} free · {formatCents(Math.round(w.dailyRate * 100))} a night
                  </MenuItem>
                ))}
              </TextField>

              {ward && freeBeds.length === 0 && (
                <Alert severity="info">No free beds in {ward.name}. Choose another ward.</Alert>
              )}

              {freeBeds.length > 0 && (
                <Box>
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    Free beds
                  </Typography>
                  <ToggleButtonGroup
                    exclusive
                    value={bedId}
                    onChange={(_e, value) => value && setBedId(value)}
                    sx={{ flexWrap: "wrap", gap: 1, "& .MuiToggleButtonGroup-grouped": { border: 1, borderColor: "divider", borderRadius: "8px !important", ml: "0 !important" } }}
                  >
                    {freeBeds.map((b) => (
                      <ToggleButton key={b._id} value={b._id} sx={{ minWidth: 72 }}>
                        {b.label}
                      </ToggleButton>
                    ))}
                  </ToggleButtonGroup>
                </Box>
              )}

              {ward && bedId && (
                <Typography variant="body2" color="text.secondary">
                  Charged at {formatCents(Math.round(ward.dailyRate * 100))} a night from now. The rate is fixed for this stay
                  {isTransfer ? "; the current bed's nights are kept at its own rate." : "."}
                </Typography>
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={!bedId || saving}>
          {saving ? "Saving…" : isTransfer ? "Transfer" : "Admit"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
