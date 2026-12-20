import { Box, TextField } from "@mui/material";

const FIELDS = [
  { name: "bloodPressure", label: "Blood pressure", placeholder: "120/80", type: "text" },
  { name: "pulse", label: "Pulse (bpm)", type: "number" },
  { name: "temperature", label: "Temperature (C)", type: "number", step: "0.1" },
  { name: "weight", label: "Weight (kg)", type: "number", step: "0.1" },
  { name: "height", label: "Height (cm)", type: "number", step: "0.1" },
  { name: "spo2", label: "SpO2 (%)", type: "number" },
];

// The one section a nurse may edit, so it takes its own disabled flag rather
// than inheriting the form's.
export default function VitalsForm({ register, disabled }) {
  return (
    <Box
      sx={{
        display: "grid",
        gap: 2,
        gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
      }}
    >
      {FIELDS.map((field) => (
        <TextField
          key={field.name}
          label={field.label}
          placeholder={field.placeholder}
          type={field.type}
          fullWidth
          disabled={disabled}
          slotProps={{ htmlInput: field.step ? { step: field.step } : undefined }}
          {...register(`vitals.${field.name}`)}
        />
      ))}
    </Box>
  );
}
