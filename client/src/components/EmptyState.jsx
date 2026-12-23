import { Stack, Typography } from "@mui/material";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";

// One look for "there is nothing here", used inside tables and on pages, so an
// empty list never reads as a broken one.
export default function EmptyState({ title = "Nothing to show", message, icon: Icon = InboxOutlinedIcon, compact = false }) {
  return (
    <Stack
      alignItems="center"
      justifyContent="center"
      spacing={0.5}
      sx={{ py: compact ? 3 : 6, px: 2, textAlign: "center", height: "100%" }}
    >
      <Icon color="disabled" sx={{ fontSize: compact ? 32 : 44 }} />
      <Typography variant="subtitle1" color="text.secondary">
        {title}
      </Typography>
      {message && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
          {message}
        </Typography>
      )}
    </Stack>
  );
}
