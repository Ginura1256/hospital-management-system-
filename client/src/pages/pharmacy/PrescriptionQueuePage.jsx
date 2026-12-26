import { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import PageHeader from "../../components/PageHeader";
import ErrorState from "../../components/ErrorState";
import EmptyState from "../../components/EmptyState";
import { pharmacyApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { formatDate } from "../../utils/dates";
import DispenseDialog from "./DispenseDialog";
import useDevice from "../../hooks/useDevice";

export default function PrescriptionQueuePage() {
  const { isPhone } = useDevice();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dispensing, setDispensing] = useState(null);
  const [toast, setToast] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    // Cleared on every load, or a failure would stay on screen after a retry
    // that worked.
    setError("");
    pharmacyApi
      .queue({ limit: 25 })
      .then((res) => {
        setItems(res.items);
        setTotal(res.pagination.total);
      })
      .catch((err) => setError(apiMessage(err, "Could not load the queue")))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "40vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <>
      <PageHeader
        title="Prescription Queue"
        subtitle={`${total} finalised consultation${total === 1 ? "" : "s"} with medicines still to hand over`}
      />

      <Stack spacing={2}>
        <ErrorState message={error} onRetry={load} sx={{ mb: 0 }} />

        {/* Only when the load worked. After a failure, "everything has been
            dispensed" would be a claim nobody has checked. */}
        {!error && !items.length && (
          <Paper variant="outlined">
            <EmptyState
              title="Nothing waiting"
              message="Every prescription from a finished consultation has been dispensed."
            />
          </Paper>
        )}

        {items.map((record) => {
          const pending = record.prescriptions.filter((p) => !p.dispensed);

          return (
            <Card key={record._id}>
              <CardContent>
                <Stack spacing={2}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    flexWrap="wrap"
                    useFlexGap
                  >
                    <Box>
                      <Typography variant="subtitle1">
                        {record.patient?.firstName} {record.patient?.lastName}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {record.patient?.patientId} - {formatDate(record.visitDate)} -{" "}
                        {record.doctorName}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      color="warning"
                      label={`${pending.length} to dispense`}
                    />
                  </Stack>

                  <Divider />

                  {/* Phones: one stacked block per line, Dispense on its own
                      row. In a table the button is the last column, off the
                      edge of a phone screen. */}
                  {isPhone ? (
                    <Stack divider={<Divider flexItem />} spacing={1.5}>
                      {record.prescriptions.map((line) => (
                        <Stack key={line._id} spacing={0.75}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                            <Typography variant="subtitle2">{line.medicineName}</Typography>
                            {line.dispensed && <Chip size="small" color="success" label="Dispensed" />}
                          </Stack>
                          <Typography variant="body2" color="text.secondary">
                            {[line.dose, line.frequency, line.durationDays ? `${line.durationDays} days` : null].filter(Boolean).join(" · ") || "-"}
                          </Typography>
                          {line.instructions && (
                            <Typography variant="body2" color="text.secondary">
                              {line.instructions}
                            </Typography>
                          )}
                          {!line.dispensed && (
                            <Button variant="outlined" fullWidth onClick={() => setDispensing({ record, line })}>
                              Dispense
                            </Button>
                          )}
                        </Stack>
                      ))}
                    </Stack>
                  ) : (
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Medicine</TableCell>
                        <TableCell>Dose</TableCell>
                        <TableCell>Frequency</TableCell>
                        <TableCell>Days</TableCell>
                        <TableCell>Instructions</TableCell>
                        <TableCell align="right">Action</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {record.prescriptions.map((line) => (
                        <TableRow key={line._id}>
                          <TableCell>{line.medicineName}</TableCell>
                          <TableCell>{line.dose || "-"}</TableCell>
                          <TableCell>{line.frequency || "-"}</TableCell>
                          <TableCell>{line.durationDays || "-"}</TableCell>
                          <TableCell>{line.instructions || "-"}</TableCell>
                          <TableCell align="right">
                            {line.dispensed ? (
                              <Chip size="small" color="success" label="Dispensed" />
                            ) : (
                              <Button
                                size="small"
                                variant="outlined"
                                onClick={() => setDispensing({ record, line })}
                              >
                                Dispense
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  )}
                </Stack>
              </CardContent>
            </Card>
          );
        })}
      </Stack>

      <DispenseDialog
        open={Boolean(dispensing)}
        record={dispensing?.record}
        line={dispensing?.line}
        onClose={() => setDispensing(null)}
        onSaved={() => {
          setDispensing(null);
          setToast("Dispensed and stock updated");
          load();
        }}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast("")}
        message={toast}
      />
    </>
  );
}
