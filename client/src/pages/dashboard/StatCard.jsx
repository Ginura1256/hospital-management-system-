import { Card, CardContent, Typography } from "@mui/material";
import { formatCents } from "../../utils/money";

// A card renders whatever the server sent. The server decides which cards a
// role gets, so there is no per-role branching here to drift out of step.
export default function StatCard({ label, value, money, hint }) {
  return (
    <Card variant="outlined" sx={{ height: "100%" }}>
      <CardContent>
        <Typography variant="body2" color="text.secondary" gutterBottom noWrap>
          {label}
        </Typography>
        <Typography variant="h4" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
          {money ? formatCents(value) : value}
        </Typography>
        {hint && (
          <Typography variant="caption" color="text.secondary">
            {hint}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}
