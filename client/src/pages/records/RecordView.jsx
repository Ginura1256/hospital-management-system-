import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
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
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PrintIcon from "@mui/icons-material/Print";
import EditIcon from "@mui/icons-material/Edit";
import { recordsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { canEditVitals, canWrite } from "../../config/permissions";
import LabStatusChip, { FlagChip } from "../../components/LabStatusChip";
import { formatDate } from "../../utils/dates";

function Field({ label, value }) {
  return (
    <Box sx={{ minWidth: 160 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography>{value || "-"}</Typography>
    </Box>
  );
}

function Section({ title, children }) {
  return (
    <Box className="print-section">
      <Typography variant="subtitle2" color="text.secondary" gutterBottom>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

const VITALS = [
  ["Blood pressure", "bloodPressure", ""],
  ["Pulse", "pulse", " bpm"],
  ["Temperature", "temperature", " C"],
  ["Weight", "weight", " kg"],
  ["Height", "height", " cm"],
  ["SpO2", "spo2", " %"],
];

export default function RecordView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [labRequests, setLabRequests] = useState([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [addError, setAddError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    recordsApi
      .get(id)
      .then(setRecord)
      .catch((err) => setError(apiMessage(err, "Could not load this record")))
      .finally(() => setLoading(false));

    // Lab results belong to the visit, so they print with it. A failure here
    // must not blank the record itself.
    recordsApi
      .labRequests(id)
      .then(setLabRequests)
      .catch(() => setLabRequests([]));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const submitAddendum = async () => {
    setSaving(true);
    setAddError("");
    try {
      const updated = await recordsApi.addAddendum(id, note.trim());
      setRecord(updated);
      setNote("");
    } catch (err) {
      setAddError(apiMessage(err, "Could not add the addendum"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "40vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) return <Alert severity="error">{error}</Alert>;

  const isFinal = record.status === "final";
  // The server also checks ownership; this only decides what to offer.
  const ownsRecord = String(record.doctor?.user?._id ?? "") === String(user._id ?? "");
  const mayAddAddendum = isFinal && canWrite(user.role, "medicalRecords") && ownsRecord;

  // A draft reached from the patient history would otherwise be a dead end:
  // read-only, with no way back to the consultation that can still be edited.
  const mayResume =
    !isFinal && canEditVitals(user.role) && (ownsRecord || !canWrite(user.role, "medicalRecords"));
  const appointmentId = record.appointment?._id ?? record.appointment;
  const vitals = record.vitals || {};
  const hasVitals = VITALS.some(([, key]) => vitals[key] !== undefined && vitals[key] !== "");

  return (
    <>
      <Stack direction="row" spacing={1} className="no-print" sx={{ mb: 1 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate(-1)}>
          Back
        </Button>
        <Box sx={{ flex: 1 }} />
        {mayResume && appointmentId && (
          <Button
            variant="contained"
            startIcon={<EditIcon />}
            onClick={() => navigate(`/consultations/${appointmentId}`)}
          >
            {canWrite(user.role, "medicalRecords") ? "Continue editing" : "Record vitals"}
          </Button>
        )}
        <Button startIcon={<PrintIcon />} onClick={() => window.print()}>
          Print
        </Button>
      </Stack>

      <Box className="printable">
        <Card>
          <CardContent>
            <Stack spacing={3}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="flex-start"
                flexWrap="wrap"
                useFlexGap
              >
                <Box>
                  <Typography variant="h6">Medical Record</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {formatDate(record.visitDate)}
                  </Typography>
                </Box>
                <Chip
                  label={isFinal ? "Final" : "Draft"}
                  color={isFinal ? "success" : "warning"}
                  size="small"
                />
              </Stack>

              <Divider />

              <Stack direction="row" spacing={4} flexWrap="wrap" useFlexGap className="print-section">
                <Field
                  label="Patient"
                  value={`${record.patient?.firstName ?? ""} ${record.patient?.lastName ?? ""}`}
                />
                <Field label="Patient ID" value={record.patient?.patientId} />
                <Field label="Gender" value={record.patient?.gender} />
                <Field label="Blood group" value={record.patient?.bloodGroup} />
                <Field label="Doctor" value={record.doctor?.user?.name} />
                <Field label="Department" value={record.doctor?.department?.name} />
              </Stack>

              <Divider />

              {hasVitals && (
                <Section title="Vitals">
                  <Stack direction="row" spacing={4} flexWrap="wrap" useFlexGap>
                    {VITALS.filter(([, key]) => vitals[key] !== undefined && vitals[key] !== "").map(
                      ([label, key, unit]) => (
                        <Field key={key} label={label} value={`${vitals[key]}${unit}`} />
                      )
                    )}
                  </Stack>
                </Section>
              )}

              {record.chiefComplaint && (
                <Section title="Chief complaint">
                  <Typography sx={{ whiteSpace: "pre-wrap" }}>{record.chiefComplaint}</Typography>
                </Section>
              )}

              <Section title="Diagnosis">
                <Typography sx={{ whiteSpace: "pre-wrap" }}>{record.diagnosis || "-"}</Typography>
              </Section>

              {record.clinicalNotes && (
                <Section title="Clinical notes">
                  <Typography sx={{ whiteSpace: "pre-wrap" }}>{record.clinicalNotes}</Typography>
                </Section>
              )}

              {record.treatmentPlan && (
                <Section title="Treatment plan">
                  <Typography sx={{ whiteSpace: "pre-wrap" }}>{record.treatmentPlan}</Typography>
                </Section>
              )}

              {record.prescriptions?.length > 0 && (
                <Section title="Prescription">
                  <Paper variant="outlined">
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Medicine</TableCell>
                          <TableCell>Dose</TableCell>
                          <TableCell>Frequency</TableCell>
                          <TableCell>Duration</TableCell>
                          <TableCell>Instructions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {record.prescriptions.map((line) => (
                          <TableRow key={line._id || line.medicineName}>
                            <TableCell>{line.medicineName}</TableCell>
                            <TableCell>{line.dose || "-"}</TableCell>
                            <TableCell>{line.frequency || "-"}</TableCell>
                            <TableCell>
                              {line.durationDays ? `${line.durationDays} days` : "-"}
                            </TableCell>
                            <TableCell>{line.instructions || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Paper>
                </Section>
              )}

              {labRequests.length > 0 && (
                <Section title="Laboratory">
                  <Paper variant="outlined">
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Test</TableCell>
                          <TableCell>Status</TableCell>
                          <TableCell>Result</TableCell>
                          <TableCell>Reference</TableCell>
                          <TableCell>Notes</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {labRequests.map((r) => (
                          <TableRow key={r._id}>
                            <TableCell>
                              {r.test?.name}
                              {r.priority === "urgent" && (
                                <Chip size="small" color="error" label="Urgent" sx={{ ml: 1 }} />
                              )}
                            </TableCell>
                            <TableCell>
                              <LabStatusChip status={r.status} />
                            </TableCell>
                            <TableCell>
                              {r.status === "resulted" ? (
                                <Stack direction="row" spacing={1} alignItems="center">
                                  <span>
                                    {r.resultValue} {r.resultUnit}
                                  </span>
                                  <FlagChip flag={r.flag} />
                                </Stack>
                              ) : (
                                "-"
                              )}
                            </TableCell>
                            <TableCell>{r.test?.referenceRange || "-"}</TableCell>
                            <TableCell>{r.resultNotes || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Paper>
                </Section>
              )}

              {record.followUpDate && (
                <Section title="Follow-up">
                  <Typography>{formatDate(record.followUpDate)}</Typography>
                </Section>
              )}

              {record.addenda?.length > 0 && (
                <Section title="Addenda">
                  <Stack spacing={1}>
                    {record.addenda.map((item) => (
                      <Paper key={item._id} variant="outlined" sx={{ p: 1.5 }}>
                        <Typography variant="caption" color="text.secondary">
                          {item.addedBy?.name} - {new Date(item.addedAt).toLocaleString()}
                        </Typography>
                        <Typography sx={{ whiteSpace: "pre-wrap" }}>{item.note}</Typography>
                      </Paper>
                    ))}
                  </Stack>
                </Section>
              )}

              <Divider />

              <Typography variant="caption" color="text.secondary">
                Recorded by {record.createdBy?.name}
                {record.finalizedAt && ` - finalised ${new Date(record.finalizedAt).toLocaleString()}`}
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      </Box>

      {mayAddAddendum && (
        <Card className="no-print" sx={{ mt: 2 }}>
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="subtitle2">Add addendum</Typography>
              <Typography variant="body2" color="text.secondary">
                A finalised record cannot be edited. Corrections and new information are appended.
              </Typography>
              {addError && <Alert severity="error">{addError}</Alert>}
              <TextField
                label="Note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                multiline
                minRows={3}
                fullWidth
              />
              <Box>
                <Button
                  variant="contained"
                  onClick={submitAddendum}
                  disabled={!note.trim() || saving}
                >
                  {saving ? "Adding..." : "Add addendum"}
                </Button>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      )}
    </>
  );
}
