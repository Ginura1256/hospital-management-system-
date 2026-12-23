import { Card, CardActionArea, CardContent, Stack, Typography } from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Link as RouterLink } from "react-router-dom";
import { formatCents } from "../../utils/money";

// A card renders whatever the server sent. The server decides which cards a
// role gets, so there is no per-role branching here to drift out of step.
// With a `to`, the whole card is a link to the list behind the number.
export default function StatCard({ label, value, money, hint, to }) {
  const body = (
    <CardContent>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
        <Typography variant="body2" color="text.secondary" gutterBottom noWrap>
          {label}
        </Typography>
        {to && <ChevronRightIcon fontSize="small" color="action" sx={{ mt: -0.25 }} />}
      </Stack>
      <Typography variant="h4" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
        {money ? formatCents(value) : value}
      </Typography>
      {hint && (
        <Typography variant="caption" color="text.secondary">
          {hint}
        </Typography>
      )}
    </CardContent>
  );

  return (
    <Card
      variant="outlined"
      sx={{
        height: "100%",
        transition: "border-color 120ms ease",
        ...(to && { "&:hover": { borderColor: "primary.main" } }),
      }}
    >
      {to ? (
        <CardActionArea component={RouterLink} to={to} sx={{ height: "100%" }} aria-label={`${label}: open list`}>
          {body}
        </CardActionArea>
      ) : (
        body
      )}
    </Card>
  );
}
