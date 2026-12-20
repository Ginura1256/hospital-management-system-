import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { recordsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { formatDate } from "../../utils/dates";

export default function HistoryTimeline({ patientId }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    recordsApi
      .forPatient(patientId, { page, limit: 10 })
      .then((res) => {
        if (cancelled) return;
        // Pages append, so a long history reads as one continuous timeline.
        setItems((prev) => (page === 1 ? res.items : [...prev, ...res.items]));
        setTotal(res.pagination.total);
      })
      .catch((err) => {
        if (!cancelled) setError(apiMessage(err, "Could not load the history"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [patientId, page]);

  if (loading && page === 1) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) return <Alert severity="error">{error}</Alert>;

  if (!items.length) {
    return (
      <Box sx={{ py: 6, textAlign: "center" }}>
        <Typography color="text.secondary">No consultations recorded for this patient.</Typography>
      </Box>
    );
  }

  return (
    <Stack spacing={2}>
      {items.map((record) => (
        <Paper
          key={record._id}
          variant="outlined"
          sx={{ p: 2, cursor: "pointer", "&:hover": { borderColor: "primary.main" } }}
          onClick={() => navigate(`/records/${record._id}`)}
        >
          <Stack spacing={1}>
            <Stack
              direction="row"
              spacing={2}
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <Typography variant="subtitle2">{formatDate(record.visitDate)}</Typography>
              <Chip
                size="small"
                label={record.status === "final" ? "Final" : "Draft"}
                color={record.status === "final" ? "success" : "warning"}
              />
            </Stack>

            <Typography variant="body2" color="text.secondary">
              {record.doctor?.user?.name}
              {record.doctor?.department?.name && ` - ${record.doctor.department.name}`}
            </Typography>

            <Divider />

            <Typography>
              {record.diagnosis || (
                <Box component="span" sx={{ color: "text.secondary", fontStyle: "italic" }}>
                  No diagnosis recorded yet
                </Box>
              )}
            </Typography>

            {record.prescriptions?.length > 0 && (
              <Typography variant="caption" color="text.secondary">
                {record.prescriptions.length} medicine
                {record.prescriptions.length === 1 ? "" : "s"} prescribed
              </Typography>
            )}
          </Stack>
        </Paper>
      ))}

      {items.length < total && (
        <Box sx={{ textAlign: "center" }}>
          <Button onClick={() => setPage((p) => p + 1)} disabled={loading}>
            {loading ? "Loading..." : `Show older visits (${total - items.length} more)`}
          </Button>
        </Box>
      )}
    </Stack>
  );
}
