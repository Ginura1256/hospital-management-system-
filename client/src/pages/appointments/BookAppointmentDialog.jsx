import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Autocomplete,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { appointmentsApi, departmentsApi, doctorsApi, patientsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import useDebounce from "../../hooks/useDebounce";
import SlotPicker from "./SlotPicker";
import { today } from "../../utils/dates";

export default function BookAppointmentDialog({ open, onClose, onSaved }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [patientInput, setPatientInput] = useState("");
  const [patientOptions, setPatientOptions] = useState([]);
  const [patientLoading, setPatientLoading] = useState(false);
  const [patient, setPatient] = useState(null);
  const debouncedPatient = useDebounce(patientInput, 400);

  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [departmentId, setDepartmentId] = useState("");
  const [doctorId, setDoctorId] = useState("");

  const [date, setDate] = useState(today());
  const [startTime, setStartTime] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setPatient(null);
    setPatientInput("");
    setPatientOptions([]);
    setDepartmentId("");
    setDoctorId("");
    setDate(today());
    setStartTime("");
    setReason("");

    Promise.all([departmentsApi.list({ limit: 100 }), doctorsApi.list({ limit: 100 })])
      .then(([deps, docs]) => {
        setDepartments(deps.items);
        setDoctors(docs.items);
      })
      .catch((err) => setError(apiMessage(err, "Could not load departments and doctors")));
  }, [open]);

  useEffect(() => {
    if (!open || debouncedPatient.trim().length < 2) {
      setPatientOptions([]);
      return;
    }

    setPatientLoading(true);
    patientsApi
      .list({ q: debouncedPatient, limit: 20 })
      .then((res) => setPatientOptions(res.items))
      .catch(() => setPatientOptions([]))
      .finally(() => setPatientLoading(false));
  }, [debouncedPatient, open]);

  const visibleDoctors = useMemo(
    () => (departmentId ? doctors.filter((d) => d.department?._id === departmentId) : doctors),
    [doctors, departmentId]
  );

  const selectedDoctor = doctors.find((d) => d._id === doctorId);

  // Changing doctor or date invalidates whichever slot was picked.
  useEffect(() => {
    setStartTime("");
  }, [doctorId, date]);

  const submit = async () => {
    setError("");
    setSaving(true);
    try {
      await appointmentsApi.book({
        patient: patient._id,
        doctor: doctorId,
        date,
        startTime,
        ...(reason.trim() && { reason: reason.trim() }),
      });
      onSaved();
    } catch (err) {
      setError(apiMessage(err, "Could not book the appointment"));
    } finally {
      setSaving(false);
    }
  };

  const ready = patient && doctorId && date && startTime;

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Book Appointment</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}

          <Autocomplete
            options={patientOptions}
            value={patient}
            onChange={(_e, v) => setPatient(v)}
            inputValue={patientInput}
            onInputChange={(_e, v) => setPatientInput(v)}
            loading={patientLoading}
            isOptionEqualToValue={(a, b) => a._id === b._id}
            getOptionLabel={(o) => `${o.patientId} - ${o.firstName} ${o.lastName}`}
            filterOptions={(x) => x}
            noOptionsText={
              patientInput.trim().length < 2 ? "Type at least 2 characters" : "No patients found"
            }
            renderInput={(params) => (
              <TextField
                {...params}
                label="Patient"
                placeholder="Search by name, patient ID or phone"
                slotProps={{
                  input: {
                    ...params.InputProps,
                    endAdornment: (
                      <>
                        {patientLoading && <CircularProgress size={16} />}
                        {params.InputProps.endAdornment}
                      </>
                    ),
                  },
                }}
              />
            )}
          />

          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              select
              label="Department"
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setDoctorId("");
              }}
              fullWidth
            >
              <MenuItem value="">All departments</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d._id} value={d._id}>
                  {d.name}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              label="Doctor"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              fullWidth
            >
              {visibleDoctors.length === 0 && <MenuItem disabled>No doctors</MenuItem>}
              {visibleDoctors.map((d) => (
                <MenuItem key={d._id} value={d._id}>
                  {d.user?.name} - {d.specialization}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          <TextField
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today() } }}
            fullWidth
          />

          <Stack spacing={1}>
            <Typography variant="subtitle2">Available times</Typography>
            <SlotPicker
              doctorId={doctorId}
              date={date}
              value={startTime}
              onChange={setStartTime}
            />
          </Stack>

          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            multiline
            minRows={2}
            fullWidth
          />

          {selectedDoctor && (
            <Typography variant="body2" color="text.secondary">
              Consultation fee: Rs. {selectedDoctor.consultationFee}
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={submit} variant="contained" disabled={!ready || saving}>
          {saving ? "Booking..." : "Confirm Booking"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
