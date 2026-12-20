import { Card, CardContent, Stack, Typography } from "@mui/material";
import { useAuth } from "../auth/AuthContext";
import { ROLE_LABELS } from "../config/navByRole";

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <Stack spacing={2}>
      <Typography variant="h5">Welcome, {user?.name}</Typography>

      <Card>
        <CardContent>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Signed in as
          </Typography>
          <Typography>{ROLE_LABELS[user?.role] ?? user?.role}</Typography>
        </CardContent>
      </Card>
    </Stack>
  );
}
