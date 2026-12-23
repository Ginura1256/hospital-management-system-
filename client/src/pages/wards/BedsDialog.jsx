import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { admissionsApi, bedsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { personName } from "../admissions/admissionMeta";

// The beds of one ward. Occupancy comes from the bed board, so a bed with a
// patient in it shows who, and cannot be taken out of service or removed (the
// server refuses that too).
export default function BedsDialog({ open, ward, onClose }) {
  const [beds, setBeds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!ward) return;
    setLoading(true);
    try {
      const board = await admissionsApi.bedBoard();
      setBeds(board.find((w) => w._id === ward._id)?.beds || []);
    } catch (err) {
      setError(apiMessage(err, "Could not load beds"));
    } finally {
      setLoading(false);
    }
  }, [ward]);

  useEffect(() => {
    if (open) {
      setError("");
      setLabel("");
      load();
    }
  }, [open, load]);

  const act = async (fn) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      await load();
    } catch (err) {
      setError(apiMessage(err, "That did not work"));
    } finally {
      setBusy(false);
    }
  };

  const validLabel = /^[A-Za-z0-9-]{1,20}$/.test(label.trim());

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Beds in {ward?.name}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}

          <Stack direction="row" spacing={1} alignItems="flex-start">
            <TextField
              size="small"
              label="New bed label"
              placeholder="G-09"
              value={label}
              onChange={(e) => setLabel(e.target.value.toUpperCase())}
              error={label !== "" && !validLabel}
              helperText={label !== "" && !validLabel ? "Letters, digits and hyphens, up to 20" : " "}
              inputProps={{ maxLength: 20 }}
            />
            <Button
              variant="contained"
              disabled={!validLabel || busy}
              onClick={() => act(async () => { await bedsApi.create({ ward: ward._id, label: label.trim() }); setLabel(""); })}
              sx={{ mt: 0.25 }}
            >
              Add bed
            </Button>
          </Stack>

          {loading ? (
            <Skeleton variant="rounded" height={160} />
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Bed</TableCell>
                  <TableCell>Now</TableCell>
                  <TableCell align="center">In service</TableCell>
                  <TableCell align="right">Remove</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {beds.map((b) => (
                  <TableRow key={b._id}>
                    <TableCell>{b.label}</TableCell>
                    <TableCell>
                      {b.occupant ? (
                        <Chip size="small" color="primary" variant="outlined" label={`${personName(b.occupant.patient)} · ${b.occupant.admissionNo}`} />
                      ) : b.outOfService ? (
                        "Out of service"
                      ) : (
                        "Free"
                      )}
                    </TableCell>
                    <TableCell align="center">
                      <Tooltip title={b.occupant ? "A patient is in this bed" : ""}>
                        <span>
                          <Switch
                            size="small"
                            checked={!b.outOfService}
                            disabled={busy || Boolean(b.occupant)}
                            onChange={(e) => act(() => bedsApi.update(b._id, { outOfService: !e.target.checked }))}
                          />
                        </span>
                      </Tooltip>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title={b.occupant ? "A patient is in this bed" : "Remove bed"}>
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={busy || Boolean(b.occupant)}
                            onClick={() => act(() => bedsApi.deactivate(b._id))}
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
                {beds.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4}>No beds yet. Add the first one above.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
