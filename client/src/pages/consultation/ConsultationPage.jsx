import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useFieldArray, useForm } from "react-hook-form";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PageHeader from "../../components/PageHeader";
import ConfirmDialog from "../../components/ConfirmDialog";
import { appointmentsApi, recordsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { canEditVitals, canWrite } from "../../config/permissions";
import { formatDate } from "../../utils/dates";
import VitalsForm from "./VitalsForm";
import PrescriptionLines from "./PrescriptionLines";
import LabRequestSection from "./LabRequestSection";
import AdmissionRequestSection from "./AdmissionRequestSection";

const EMPTY = {
  chiefComplaint: "",
  vitals: { bloodPressure: "", pulse: "", temperature: "", weight: "", height: "", spo2: "" },
  diagnosis: "",
  clinicalNotes: "",
  treatmentPlan: "",
  followUpDate: "",
  prescriptions: [],
};

// Empty strings must not reach the API as values: a blank number would fail
// validation, and a blank follow-up date is "no date", not a malformed one.
function toPayload(values, fieldsAllowed) {
  const vitals = {};
  for (const [key, value] of Object.entries(values.vitals || {})) {
    if (value === "" || value === null || value === undefined) continue;
    vitals[key] = key === "bloodPressure" ? value : Number(value);
  }

  if (fieldsAllowed === "vitals") return { vitals };

  return {
    chiefComplaint: values.chiefComplaint || "",
    vitals,
    diagnosis: values.diagnosis || "",
    clinicalNotes: values.clinicalNotes || "",
    treatmentPlan: values.treatmentPlan || "",
    ...(values.followUpDate ? { followUpDate: values.followUpDate } : {}),
    prescriptions: (values.prescriptions || [])
      .filter((line) => line.medicineName?.trim())
      .map((line) => ({
        medicineName: line.medicineName.trim(),
        dose: line.dose || "",
        frequency: line.frequency || "",
        instructions: line.instructions || "",
        ...(line.durationDays ? { durationDays: Number(line.durationDays) } : {}),
      })),
  };
}

function toForm(record) {
  return {
    chiefComplaint: record.chiefComplaint || "",
    vitals: {
      bloodPressure: record.vitals?.bloodPressure ?? "",
      pulse: record.vitals?.pulse ?? "",
      temperature: record.vitals?.temperature ?? "",
      weight: record.vitals?.weight ?? "",
      height: record.vitals?.height ?? "",
      spo2: record.vitals?.spo2 ?? "",
    },
    diagnosis: record.diagnosis || "",
    clinicalNotes: record.clinicalNotes || "",
    treatmentPlan: record.treatmentPlan || "",
    followUpDate: record.followUpDate || "",
    prescriptions: (record.prescriptions || []).map((line) => ({
      medicineName: line.medicineName || "",
      dose: line.dose || "",
      frequency: line.frequency || "",
      durationDays: line.durationDays ?? "",
      instructions: line.instructions || "",
    })),
  };
}

export default function ConsultationPage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const isDoctor = canWrite(user.role, "medicalRecords");
  const vitalsOnly = !isDoctor && canEditVitals(user.role);

  const [appointment, setAppointment] = useState(null);
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [toast, setToast] = useState("");
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: EMPTY });

  const { fields, append, remove } = useFieldArray({ control, name: "prescriptions" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const appt = await appointmentsApi.get(appointmentId);
      setAppointment(appt);

      let existing = await recordsApi.byAppointment(appointmentId);

      // Only a doctor may open a consultation; a nurse joins one that exists.
      if (!existing && isDoctor) existing = await recordsApi.create(appointmentId);

      setRecord(existing);
      if (existing) reset(toForm(existing));
    } catch (err) {
      setError(apiMessage(err, "Could not open this consultation"));
    } finally {
      setLoading(false);
    }
  }, [appointmentId, isDoctor, reset]);

  useEffect(() => {
    load();
  }, [load]);

  const isFinal = record?.status === "final";
  const readOnly = isFinal || (!isDoctor && !vitalsOnly);

  const saveDraft = async (values) => {
    setSaveError("");
    try {
      const updated = await recordsApi.update(
        record._id,
        toPayload(values, vitalsOnly ? "vitals" : "all")
      );
      setRecord(updated);
      reset(toForm(updated));
      setToast("Draft saved");
    } catch (err) {
      setSaveError(apiMessage(err, "Could not save the draft"));
    }
  };

  const finalize = async () => {
    setFinalizing(true);
    setSaveError("");
    try {
      // Save first: finalising checks the stored document, not the form, so
      // unsaved edits would otherwise be judged against stale values.
      await recordsApi.update(record._id, toPayload(getValues(), "all"));
      const finalRecord = await recordsApi.finalize(record._id);
      setConfirmFinalize(false);
      navigate(`/records/${finalRecord._id}`, { replace: true });
    } catch (err) {
      setSaveError(apiMessage(err, "Could not finalise"));
      setConfirmFinalize(false);
    } finally {
      setFinalizing(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "40vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/appointments")}>
          Back to appointments
        </Button>
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      </>
    );
  }

  if (!record) {
    return (
      <>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/appointments")}>
          Back to appointments
        </Button>
        <Alert severity="info" sx={{ mt: 2 }}>
          No consultation has been started for this appointment yet. The attending doctor opens it.
        </Alert>
      </>
    );
  }

  const patient = record.patient;

  return (
    <>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate("/appointments")}
        sx={{ mb: 1 }}
      >
        Back to appointments
      </Button>

      <PageHeader
        title="Consultation"
        subtitle={`${formatDate(record.visitDate)} - ${appointment?.startTime ?? ""}`}
        action={<Chip label={isFinal ? "Final" : "Draft"} color={isFinal ? "success" : "warning"} />}
      />

      <Stack spacing={2}>
        <Card>
          <CardContent>
            <Stack direction="row" spacing={4} flexWrap="wrap" useFlexGap>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Patient
                </Typography>
                <Typography>
                  {patient?.firstName} {patient?.lastName}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Patient ID
                </Typography>
                <Typography>{patient?.patientId}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Gender
                </Typography>
                <Typography sx={{ textTransform: "capitalize" }}>{patient?.gender}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Blood group
                </Typography>
                <Typography>{patient?.bloodGroup || "-"}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Doctor
                </Typography>
                <Typography>{record.doctor?.user?.name}</Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        {vitalsOnly && (
          <Alert severity="info">
            You can record vitals on this consultation. The diagnosis, notes and prescription are
            written by the attending doctor.
          </Alert>
        )}

        {isFinal && (
          <Alert severity="success">
            This consultation is finalised and can no longer be edited.{" "}
            <Button size="small" onClick={() => navigate(`/records/${record._id}`)}>
              Open the record
            </Button>
          </Alert>
        )}

        {saveError && <Alert severity="error">{saveError}</Alert>}

        <form onSubmit={handleSubmit(saveDraft)} noValidate>
          <Stack spacing={2}>
            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <Typography variant="subtitle2">Vitals</Typography>
                  <VitalsForm register={register} disabled={readOnly} />
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack spacing={2}>
                  <TextField
                    label="Chief complaint"
                    fullWidth
                    multiline
                    minRows={2}
                    disabled={readOnly || vitalsOnly}
                    {...register("chiefComplaint")}
                  />
                  <TextField
                    label="Diagnosis"
                    fullWidth
                    multiline
                    minRows={2}
                    disabled={readOnly || vitalsOnly}
                    helperText="Required before finalising"
                    {...register("diagnosis")}
                  />
                  <TextField
                    label="Clinical notes"
                    fullWidth
                    multiline
                    minRows={4}
                    disabled={readOnly || vitalsOnly}
                    {...register("clinicalNotes")}
                  />
                  <TextField
                    label="Treatment plan"
                    fullWidth
                    multiline
                    minRows={3}
                    disabled={readOnly || vitalsOnly}
                    {...register("treatmentPlan")}
                  />
                  <TextField
                    label="Follow-up date"
                    type="date"
                    disabled={readOnly || vitalsOnly}
                    slotProps={{ inputLabel: { shrink: true } }}
                    sx={{ maxWidth: 240 }}
                    {...register("followUpDate")}
                  />
                </Stack>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <PrescriptionLines
                  fields={fields}
                  append={append}
                  remove={remove}
                  register={register}
                  errors={errors}
                  disabled={readOnly || vitalsOnly}
                />
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <LabRequestSection
                  recordId={record._id}
                  canOrder={isDoctor && !isFinal}
                />
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                {/* Same rule as tests: decided while the consultation is a
                    draft, by the doctor; a nurse sees the status only. */}
                <AdmissionRequestSection recordId={record._id} canRequest={isDoctor && !isFinal} />
              </CardContent>
            </Card>

            {!isFinal && (
              <>
                <Divider />
                <Stack direction="row" spacing={2} justifyContent="flex-end">
                  <Button type="submit" variant="outlined" disabled={isSubmitting}>
                    {isSubmitting ? "Saving..." : "Save draft"}
                  </Button>
                  {isDoctor && (
                    <Button
                      variant="contained"
                      onClick={() => setConfirmFinalize(true)}
                      disabled={isSubmitting}
                    >
                      Finalise consultation
                    </Button>
                  )}
                </Stack>
              </>
            )}
          </Stack>
        </form>
      </Stack>

      <ConfirmDialog
        open={confirmFinalize}
        title="Finalise this consultation?"
        message="The record becomes read-only and the appointment is marked completed. Later changes can only be added as an addendum."
        confirmLabel="Finalise"
        busy={finalizing}
        onConfirm={finalize}
        onClose={() => setConfirmFinalize(false)}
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
