import { Box, Card, CardActionArea, CardContent, Stack, Tooltip, Typography } from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Link as RouterLink } from "react-router-dom";
import { formatCents } from "../../utils/money";

// A card renders whatever the server sent. The server decides which cards a
// role gets, so there is no per-role branching here to drift out of step.
// With a `to`, the whole card is a link to the list behind the number.
// tone ("error" | "warning") marks a card that needs attention: a coloured
// left edge and number. The colour is never the only signal: the label and
// hint already say what the number means.
//
// Every card has the same three lines at fixed heights (label, number, hint),
// so cards side by side are always the same height, whether or not they have a
// hint and however long the number is. The number never wraps: money is set a
// little smaller, and anything still too wide is cut with an ellipsis, with
// the full figure on hover.
export default function StatCard({ label, value, money, hint, to, tone }) {
  const text = money ? formatCents(value) : String(value ?? "");

  const body = (
    <CardContent sx={{ px: { xs: 1.5, sm: 2 }, py: { xs: 1.5, sm: 2 }, "&:last-child": { pb: { xs: 1.5, sm: 2 } } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ height: 24 }}>
        <Typography variant="body2" color="text.secondary" noWrap>
          {label}
        </Typography>
        {to && <ChevronRightIcon fontSize="small" color="action" sx={{ ml: 1, flexShrink: 0 }} />}
      </Stack>

      <Box sx={{ height: { xs: 40, sm: 48 }, display: "flex", alignItems: "center", minWidth: 0 }}>
        <Tooltip title={text} placement="top-start" disableInteractive>
          <Typography
            component="div"
            sx={{
              fontWeight: 600,
              lineHeight: 1.2,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              fontSize: money ? { xs: "1.4rem", md: "1.75rem" } : { xs: "1.6rem", md: "2.125rem" },
              ...(tone && { color: `${tone}.main` }),
            }}
          >
            {text}
          </Typography>
        </Tooltip>
      </Box>

      {/* Always present, so a card without a hint is as tall as one with. */}
      <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ height: 20 }}>
        {hint || "\u00A0"}
      </Typography>
    </CardContent>
  );

  return (
    <Card
      variant="outlined"
      sx={{
        height: "100%",
        transition: "border-color 120ms ease",
        ...(tone && { borderLeft: 4, borderLeftColor: `${tone}.main` }),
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
