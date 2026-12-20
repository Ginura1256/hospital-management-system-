import { Button, MenuItem, Stack, TextField } from "@mui/material";
import { STATUS_OPTIONS } from "../../components/StatusChip";
import { addDays, today } from "../../utils/dates";

export default function AppointmentFilters({
  date,
  onDateChange,
  doctorId,
  onDoctorChange,
  status,
  onStatusChange,
  doctors,
  showDoctor = true,
}) {
  return (
    <Stack
      direction={{ xs: "column", md: "row" }}
      spacing={2}
      alignItems={{ md: "center" }}
      flexWrap="wrap"
      useFlexGap
    >
      <TextField
        label="Date"
        type="date"
        value={date}
        onChange={(e) => onDateChange(e.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
        sx={{ minWidth: 180 }}
      />

      <Stack direction="row" spacing={1}>
        <Button size="small" onClick={() => onDateChange(addDays(date, -1))}>
          Prev
        </Button>
        <Button size="small" onClick={() => onDateChange(today())}>
          Today
        </Button>
        <Button size="small" onClick={() => onDateChange(addDays(date, 1))}>
          Next
        </Button>
      </Stack>

      {showDoctor && (
        <TextField
          select
          label="Doctor"
          value={doctorId}
          onChange={(e) => onDoctorChange(e.target.value)}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="">All doctors</MenuItem>
          {doctors.map((d) => (
            <MenuItem key={d._id} value={d._id}>
              {d.user?.name}
            </MenuItem>
          ))}
        </TextField>
      )}

      <TextField
        select
        label="Status"
        value={status}
        onChange={(e) => onStatusChange(e.target.value)}
        sx={{ minWidth: 180 }}
      >
        <MenuItem value="">All statuses</MenuItem>
        {STATUS_OPTIONS.map((o) => (
          <MenuItem key={o.value} value={o.value}>
            {o.label}
          </MenuItem>
        ))}
      </TextField>
    </Stack>
  );
}
