import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import ScienceIcon from "@mui/icons-material/Science";
import LabStatusChip, { FlagChip } from "../../components/LabStatusChip";
import { labRequestsApi, labTestsApi, recordsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";

export default function LabRequestSection({ recordId, canOrder }) {
  const [catalogue, setCatalogue] = useState([]);
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState([]);
  const [priority, setPriority] = useState("routine");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadRequests = useCallback(() => {
    if (!recordId) return;
    recordsApi
      .labRequests(recordId)
      .then(setRequests)
      .catch(() => setRequests([]));
  }, [recordId]);

  useEffect(loadRequests, [loadRequests]);

  useEffect(() => {
    if (!canOrder) return;
    labTestsApi
      .list({ limit: 100 })
      .then((res) => setCatalogue(res.items.filter((t) => t.active)))
      .catch(() => setCatalogue([]));
  }, [canOrder]);

  const order = async () => {
    setError("");
    setSaving(true);
    try {
      await labRequestsApi.create({
        medicalRecord: recordId,
        tests: selected.map((t) => t._id),
        priority,
        clinicalNote: note.trim(),
      });
      setSelected([]);
      setNote("");
      setPriority("routine");
      loadRequests();
    } catch (err) {
      setError(apiMessage(err, "Could not order the tests"));
    } finally {
      setSaving(false);
    }
  };

  const cancel = async (id) => {
    setError("");
    try {
      await labRequestsApi.cancel(id, "Cancelled by the ordering doctor");
      loadRequests();
    } catch (err) {
      setError(apiMessage(err, "Could not cancel the request"));
    }
  };

  const totalCost = selected.reduce((sum, t) => sum + (t.price || 0), 0);

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} alignItems="center">
        <ScienceIcon fontSize="small" color="action" />
        <Typography variant="subtitle2">Laboratory</Typography>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {requests.length > 0 && (
        <Paper variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Test</TableCell>
                <TableCell>Priority</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Result</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {requests.map((r) => (
                <TableRow key={r._id}>
                  <TableCell>
                    {r.test?.name}
                    <Typography variant="caption" color="text.secondary" display="block">
                      {r.test?.code}
                      {r.test?.referenceRange && ` - ref ${r.test.referenceRange}`}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={r.priority}
                      color={r.priority === "urgent" ? "error" : "default"}
                      variant={r.priority === "urgent" ? "filled" : "outlined"}
                      sx={{ textTransform: "capitalize" }}
                    />
                  </TableCell>
                  <TableCell>
                    <LabStatusChip status={r.status} />
                  </TableCell>
                  <TableCell>
                    {r.status === "resulted" ? (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="body2">
                          {r.resultValue} {r.resultUnit}
                        </Typography>
                        <FlagChip flag={r.flag} />
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        Pending
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right">
                    {canOrder && r.status === "requested" && (
                      <Button size="small" color="error" onClick={() => cancel(r._id)}>
                        Cancel
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      {requests.some((r) => r.resultNotes) && (
        <Stack spacing={1}>
          {requests
            .filter((r) => r.resultNotes)
            .map((r) => (
              <Alert key={r._id} severity={r.flag === "critical" ? "error" : "info"}>
                <strong>{r.test?.name}:</strong> {r.resultNotes}
              </Alert>
            ))}
        </Stack>
      )}

      {canOrder ? (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack spacing={2}>
            <Autocomplete
              multiple
              options={catalogue}
              value={selected}
              onChange={(_e, v) => setSelected(v)}
              isOptionEqualToValue={(a, b) => a._id === b._id}
              getOptionLabel={(t) => `${t.name} (${t.code})`}
              renderInput={(params) => (
                <TextField {...params} label="Request tests" placeholder="Search the catalogue" />
              )}
            />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                select
                label="Priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                sx={{ minWidth: 160 }}
              >
                <MenuItem value="routine">Routine</MenuItem>
                <MenuItem value="urgent">Urgent</MenuItem>
              </TextField>
              <TextField
                label="Note for the lab"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                fullWidth
                placeholder="Why the test is being ordered"
              />
            </Stack>

            <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between">
              <Typography variant="body2" color="text.secondary">
                {selected.length
                  ? `${selected.length} selected - Rs. ${totalCost}`
                  : "No tests selected"}
              </Typography>
              <Button
                variant="outlined"
                onClick={order}
                disabled={!selected.length || saving}
              >
                {saving ? "Ordering..." : "Order tests"}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      ) : (
        !requests.length && (
          <Typography variant="body2" color="text.secondary">
            No lab tests were ordered for this visit.
          </Typography>
        )
      )}

      {canOrder && (
        <Box>
          <Typography variant="caption" color="text.secondary">
            Tests can only be ordered while the consultation is a draft. Results arrive here as the
            laboratory enters them.
          </Typography>
        </Box>
      )}
    </Stack>
  );
}
