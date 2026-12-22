import { Box, Card, CardContent, Stack, Tooltip, Typography } from "@mui/material";
import { formatCents } from "../../utils/money";

// Seven bars drawn with boxes. A charting library would add several hundred
// kilobytes to a bundle that is already large, for axes this does not need:
// the scale is the maximum of seven values and the labels are weekday names.

function weekdayLabel(date) {
  // Parsed at UTC midnight and read in UTC, so the label is a property of the
  // date string itself and never slips a day in another timezone.
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
}

export default function RevenueChart({ data, loading }) {
  const series = data?.series || [];
  const max = Math.max(...series.map((d) => d.total), 0);
  const total = series.reduce((sum, d) => sum + d.total, 0);

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 2 }}>
          <Typography variant="subtitle1">Revenue, last 7 days</Typography>
          <Typography variant="body2" color="text.secondary">
            {formatCents(total)} collected
          </Typography>
        </Stack>

        {loading && (
          <Typography variant="body2" color="text.secondary">
            Loading…
          </Typography>
        )}

        {!loading && max === 0 && (
          <Typography variant="body2" color="text.secondary">
            No payments received in the last seven days.
          </Typography>
        )}

        {!loading && max > 0 && (
          <Stack direction="row" spacing={1} alignItems="flex-end" sx={{ height: 180 }}>
            {series.map((point) => (
              <Stack
                key={point.date}
                alignItems="center"
                spacing={0.5}
                sx={{ flex: 1, height: "100%", justifyContent: "flex-end" }}
              >
                <Tooltip
                  title={`${point.date}: ${formatCents(point.total)}`}
                  placement="top"
                  arrow
                >
                  <Box
                    sx={{
                      width: "100%",
                      // A day with takings always shows something, so a small
                      // amount reads as small rather than as nothing at all.
                      height: point.total > 0 ? `${Math.max(4, (point.total / max) * 100)}%` : 2,
                      bgcolor: point.total > 0 ? "primary.main" : "action.disabledBackground",
                      borderRadius: 1,
                      transition: "height 200ms ease",
                    }}
                  />
                </Tooltip>
                <Typography variant="caption" color="text.secondary">
                  {weekdayLabel(point.date)}
                </Typography>
              </Stack>
            ))}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
