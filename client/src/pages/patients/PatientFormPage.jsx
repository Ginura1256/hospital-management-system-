import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import PageHeader from "../../components/PageHeader";
import { patientsApi } from "../../api/resources";
import { apiMessage, applyServerErrors } from "../../api/client";

const GENDERS = ["male", "female", "other"];
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const EMPTY = {
  firstName: "",
  lastName: "",
  dob: "",
  gender: "",
  phone: "",
  email: "",
  address: "",
  bloodGroup: "",
  emergencyContact: { name: "", phone: "" },
};

const today = () => new Date().toISOString().slice(0, 10);

export default function PatientFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    setError: setFieldError,
    getValues,
  } = useForm({ defaultValues: EMPTY });

  useEffect(() => {
    if (!isEdit) return;
    patientsApi
      .get(id)
      .then((p) =>
        reset({
          firstName: p.firstName,
          lastName: p.lastName,
          dob: p.dob ? p.dob.slice(0, 10) : "",
          gender: p.gender,
          phone: p.phone,
          email: p.email || "",
          address: p.address || "",
          bloodGroup: p.bloodGroup || "",
          emergencyContact: {
            name: p.emergencyContact?.name || "",
            phone: p.emergencyContact?.phone || "",
          },
        })
      )
      .catch((err) => setError(apiMessage(err, "Could not load patient")))
      .finally(() => setLoading(false));
  }, [id, isEdit, reset]);

  const onSubmit = async (values) => {
    setError("");
    try {
      const saved = isEdit
        ? await patientsApi.update(id, values)
        : await patientsApi.create(values);
      navigate(`/patients/${saved._id}`, { replace: true });
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, Object.keys(getValues()))) {
        setError(apiMessage(err, "Could not save patient"));
      }
    }
  };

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
        title={isEdit ? "Edit Patient" : "Register Patient"}
        subtitle={isEdit ? "Update patient details" : "A patient ID is assigned automatically"}
      />

      <Card>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack spacing={2} sx={{ maxWidth: 720 }}>
              {error && <Alert severity="error">{error}</Alert>}

              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  label="First Name"
                  fullWidth
                  {...register("firstName", { required: "First name is required" })}
                  error={Boolean(errors.firstName)}
                  helperText={errors.firstName?.message}
                />
                <TextField
                  label="Last Name"
                  fullWidth
                  {...register("lastName", { required: "Last name is required" })}
                  error={Boolean(errors.lastName)}
                  helperText={errors.lastName?.message}
                />
              </Stack>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  label="Date of Birth"
                  type="date"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today() } }}
                  {...register("dob", {
                    required: "Date of birth is required",
                    validate: (v) =>
                      new Date(v) <= new Date() || "Date of birth cannot be in the future",
                  })}
                  error={Boolean(errors.dob)}
                  helperText={errors.dob?.message}
                />
                <TextField
                  select
                  label="Gender"
                  fullWidth
                  defaultValue=""
                  {...register("gender", { required: "Gender is required" })}
                  error={Boolean(errors.gender)}
                  helperText={errors.gender?.message}
                >
                  {GENDERS.map((g) => (
                    <MenuItem key={g} value={g} sx={{ textTransform: "capitalize" }}>
                      {g}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="Blood Group"
                  fullWidth
                  defaultValue=""
                  {...register("bloodGroup")}
                >
                  <MenuItem value="">Not known</MenuItem>
                  {BLOOD_GROUPS.map((b) => (
                    <MenuItem key={b} value={b}>
                      {b}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  label="Phone"
                  fullWidth
                  {...register("phone", { required: "Phone is required" })}
                  error={Boolean(errors.phone)}
                  helperText={errors.phone?.message}
                />
                <TextField
                  label="Email"
                  type="email"
                  fullWidth
                  {...register("email", {
                    pattern: { value: /^\S+@\S+\.\S+$/, message: "Invalid email" },
                  })}
                  error={Boolean(errors.email)}
                  helperText={errors.email?.message}
                />
              </Stack>

              <TextField label="Address" fullWidth multiline rows={2} {...register("address")} />

              <Divider />
              <Typography variant="subtitle2">Emergency contact</Typography>

              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField label="Name" fullWidth {...register("emergencyContact.name")} />
                <TextField label="Phone" fullWidth {...register("emergencyContact.phone")} />
              </Stack>

              <Stack direction="row" spacing={2} sx={{ pt: 1 }}>
                <Button type="submit" variant="contained" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : isEdit ? "Save Changes" : "Register Patient"}
                </Button>
                <Button onClick={() => navigate(-1)} disabled={isSubmitting}>
                  Cancel
                </Button>
              </Stack>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
