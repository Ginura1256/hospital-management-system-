import { Box, Button, Stack, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <Box sx={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
      <Stack spacing={2} alignItems="center">
        <Typography variant="h4">404</Typography>
        <Typography color="text.secondary">That page does not exist.</Typography>
        <Button variant="contained" onClick={() => navigate("/dashboard")}>
          Back to Dashboard
        </Button>
      </Stack>
    </Box>
  );
}
