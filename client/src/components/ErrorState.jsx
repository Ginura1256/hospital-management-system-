import { Alert, Button } from "@mui/material";

// One look for "loading failed", with a way to try again. A failed load with
// no retry leaves the user reloading the whole app to recover.
export default function ErrorState({ message, onRetry, sx }) {
  if (!message) return null;

  return (
    <Alert
      severity="error"
      sx={{ mb: 2, ...sx }}
      action={
        onRetry && (
          <Button color="inherit" size="small" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    >
      {message}
    </Alert>
  );
}
