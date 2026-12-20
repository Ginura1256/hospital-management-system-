import { Box, Button, IconButton, Paper, Stack, TextField, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";

const EMPTY_LINE = {
  medicineName: "",
  dose: "",
  frequency: "",
  durationDays: "",
  instructions: "",
};

export default function PrescriptionLines({ fields, append, remove, register, errors, disabled }) {
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="subtitle2">Prescription</Typography>
        <Button
          size="small"
          startIcon={<AddIcon />}
          onClick={() => append(EMPTY_LINE)}
          disabled={disabled}
        >
          Add medicine
        </Button>
      </Stack>

      {fields.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No medicines prescribed.
        </Typography>
      )}

      {fields.map((field, index) => (
        <Paper key={field.id} variant="outlined" sx={{ p: 2 }}>
          <Stack spacing={2}>
            <Box
              sx={{
                display: "grid",
                gap: 2,
                gridTemplateColumns: { xs: "1fr", md: "2fr 1fr 1fr 1fr auto" },
                alignItems: "start",
              }}
            >
              <TextField
                label="Medicine"
                fullWidth
                disabled={disabled}
                {...register(`prescriptions.${index}.medicineName`, {
                  required: "Medicine name is required",
                })}
                error={Boolean(errors?.prescriptions?.[index]?.medicineName)}
                helperText={errors?.prescriptions?.[index]?.medicineName?.message}
              />
              <TextField
                label="Dose"
                placeholder="500 mg"
                fullWidth
                disabled={disabled}
                {...register(`prescriptions.${index}.dose`)}
              />
              <TextField
                label="Frequency"
                placeholder="Twice daily"
                fullWidth
                disabled={disabled}
                {...register(`prescriptions.${index}.frequency`)}
              />
              <TextField
                label="Days"
                type="number"
                fullWidth
                disabled={disabled}
                {...register(`prescriptions.${index}.durationDays`, {
                  min: { value: 1, message: "At least 1 day" },
                  max: { value: 365, message: "At most 365 days" },
                })}
                error={Boolean(errors?.prescriptions?.[index]?.durationDays)}
                helperText={errors?.prescriptions?.[index]?.durationDays?.message}
              />
              <IconButton
                onClick={() => remove(index)}
                color="error"
                disabled={disabled}
                aria-label="Remove medicine"
                sx={{ mt: 1 }}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Box>

            <TextField
              label="Instructions"
              placeholder="After food"
              fullWidth
              disabled={disabled}
              {...register(`prescriptions.${index}.instructions`)}
            />
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}
