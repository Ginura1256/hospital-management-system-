import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Chip, MenuItem, Stack, TextField, Typography } from "@mui/material";
import HotelIcon from "@mui/icons-material/Hotel";
import { admissionsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { AdmissionStatusChip, WARD_TYPE_LABELS, formatInstant } from "../admissions/admissionMeta";

const ACTIVE = ["requested", "admitted", "discharge_ordered"];

// Admission is decided during the consultation, like ordering tests: the
// doctor asks for a bed while the record is a draft, and the front desk
// assigns one. Nothing clinical goes on the admission; the reason for it is
// this consultation's diagnosis.
export default function AdmissionRequestSection({ recordId, canRequest }) {
  const [admissions, setAdmissions] = useState([]);
  const [wardType, setWardType] = useState("general");
  const [urgency, setUrgency] = useState("routine");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!recordId) return;
    admissionsApi
      .list({ medicalRecord: recordId, limit: 10 })
      .then((res) => setAdmissions(res.items))
      .catch(() => setAdmissions([]));
  }, [recordId]);

  useEffect(load, [load]);

  const current = admissions.find((a) => ACTIVE.includes(a.status)) || admissions.find((a) => a.status === "discharged");

  const request = async () => {
    setSaving(true);
    setError("");
    try {
      await admissionsApi.request({ medicalRecord: recordId, wardType, urgency });
      load();
    } catch (err) {
      setError(apiMessage(err, "Could not request admission"));
    } finally {
      setSaving(false);
    }
  };

  const withdraw = async () => {
    setSaving(true);
    setError("");
    try {
      await admissionsApi.cancel(current._id, "Withdrawn by the doctor");
      load();
    } catch (err) {
      setError(apiMessage(err, "Could not withdraw the request"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} alignItems="center">
        <HotelIcon color="action" />
        <Typography variant="h6">Admission</Typography>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      {current ? (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }}>
          <Chip label={current.admissionNo} variant="outlined" />
          <AdmissionStatusChip status={current.status} />
          <Typography variant="body2" color="text.secondary">
            {current.currentBed
              ? `${current.currentWard?.name} ${current.currentBed.label} since ${formatInstant(current.admittedAt)}`
              : current.status === "requested"
                ? `Waiting for a bed${current.wardType ? ` (${WARD_TYPE_LABELS[current.wardType] || current.wardType})` : ""}${current.urgency === "urgent" ? ", urgent" : ""}`
                : current.status === "discharged"
                  ? `Discharged ${formatInstant(current.dischargedAt)}`
                  : ""}
          </Typography>
          {canRequest && current.status === "requested" && (
            <Button size="small" color="error" onClick={withdraw} disabled={saving}>
              Withdraw request
            </Button>
          )}
        </Stack>
      ) : canRequest ? (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
          <TextField select size="small" label="Ward type" value={wardType} onChange={(e) => setWardType(e.target.value)} sx={{ minWidth: 170 }}>
            {Object.entries(WARD_TYPE_LABELS).map(([value, label]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Urgency" value={urgency} onChange={(e) => setUrgency(e.target.value)} sx={{ minWidth: 130 }}>
            <MenuItem value="routine">Routine</MenuItem>
            <MenuItem value="urgent">Urgent</MenuItem>
          </TextField>
          <Button variant="outlined" startIcon={<HotelIcon />} onClick={request} disabled={saving}>
            {saving ? "Requesting…" : "Request admission"}
          </Button>
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Not admitted.
        </Typography>
      )}

      {!current && canRequest && (
        <Typography variant="caption" color="text.secondary">
          The front desk assigns the bed. The visit is billed after discharge, with bed nights included.
        </Typography>
      )}
    </Stack>
  );
}
