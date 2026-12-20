import { useEffect, useState } from "react";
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
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PageHeader from "../../components/PageHeader";
import { patientsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { canRead, canWrite } from "../../config/permissions";
import HistoryTimeline from "../records/HistoryTimeline";

function Field({ label, value }) {
  return (
    <Box sx={{ minWidth: 200 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography>{value || "-"}</Typography>
    </Box>
  );
}

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" }) : "-";

export default function PatientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const mayWrite = canWrite(user.role, "patients");
  // Every role can read a patient, but clinical history is narrower. Roles
  // without access get no History tab at all rather than one that only ever
  // reports a permission error.
  const maySeeHistory = canRead(user.role, "medicalRecords");

  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(0);

  useEffect(() => {
    patientsApi
      .get(id)
      .then(setPatient)
      .catch((err) => setError(apiMessage(err, "Could not load patient")))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "40vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) return <Alert severity="error">{error}</Alert>;

  return (
    <>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/patients")} sx={{ mb: 1 }}>
        Back to patients
      </Button>

      <PageHeader
        title={`${patient.firstName} ${patient.lastName}`}
        subtitle={patient.patientId}
        action={
          mayWrite && (
            <Button
              variant="contained"
              startIcon={<EditIcon />}
              onClick={() => navigate(`/patients/${id}/edit`)}
            >
              Edit
            </Button>
          )
        }
      />

      <Card>
        <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ px: 2, pt: 1 }}>
          <Tab label="Details" />
          {maySeeHistory && <Tab label="History" />}
        </Tabs>
        <Divider />

        <CardContent>
          {tab === 0 && (
            <Stack spacing={3}>
              <Stack direction="row" spacing={4} flexWrap="wrap" useFlexGap>
                <Field label="Patient ID" value={patient.patientId} />
                <Field label="Date of Birth" value={formatDate(patient.dob)} />
                <Field
                  label="Gender"
                  value={
                    patient.gender && (
                      <Box component="span" sx={{ textTransform: "capitalize" }}>
                        {patient.gender}
                      </Box>
                    )
                  }
                />
                <Field label="Blood Group" value={patient.bloodGroup} />
                <Field
                  label="Status"
                  value={
                    <Chip
                      size="small"
                      label={patient.active ? "Active" : "Inactive"}
                      color={patient.active ? "success" : "default"}
                    />
                  }
                />
              </Stack>

              <Divider />

              <Stack direction="row" spacing={4} flexWrap="wrap" useFlexGap>
                <Field label="Phone" value={patient.phone} />
                <Field label="Email" value={patient.email} />
                <Field label="Address" value={patient.address} />
              </Stack>

              <Divider />

              <Stack direction="row" spacing={4} flexWrap="wrap" useFlexGap>
                <Field label="Emergency Contact" value={patient.emergencyContact?.name} />
                <Field label="Emergency Phone" value={patient.emergencyContact?.phone} />
              </Stack>
            </Stack>
          )}

          {tab === 1 && maySeeHistory && <HistoryTimeline patientId={id} />}
        </CardContent>
      </Card>
    </>
  );
}
