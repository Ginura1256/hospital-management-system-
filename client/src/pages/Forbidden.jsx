import { Box, Button, Stack, Typography } from "@mui/material";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { ROLE_LABELS } from "../config/navByRole";

// Shown when a signed-in user opens a page their role cannot use. They stay
// signed in: this is "not for you", not "who are you". The server refuses the
// data behind the page as well, so this screen is courtesy, not protection.
export default function Forbidden() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <Box sx={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
      <Stack spacing={2} alignItems="center" sx={{ textAlign: "center", maxWidth: 420 }}>
        <LockOutlinedIcon color="action" sx={{ fontSize: 48 }} />
        <Typography variant="h4">Not allowed</Typography>
        <Typography color="text.secondary">
          Your role{user?.role ? ` (${ROLE_LABELS[user.role] || user.role})` : ""} does not have
          access to this page. If you need it for your work, ask an administrator.
        </Typography>
        <Button variant="contained" onClick={() => navigate("/dashboard", { replace: true })}>
          Back to Dashboard
        </Button>
      </Stack>
    </Box>
  );
}
