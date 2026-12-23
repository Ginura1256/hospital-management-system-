import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import { useAuth } from "../auth/AuthContext";
import { apiMessage, safeNextPath } from "../api/client";
import { canOpen } from "../config/routeAccess";

export default function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Where to go after signing in. Two sources: router state when a guarded
  // route sent us here, or ?next= when an expired session did (that redirect
  // is a full page load, which loses router state). Both are checked.
  const params = new URLSearchParams(location.search);
  const expired = params.get("expired") === "1";
  const remembered =
    safeNextPath(location.state?.from?.pathname) || safeNextPath(params.get("next"));

  // The remembered page belongs to whoever was signed in before, who may not
  // be the person signing in now. Return there only if THIS role may open it;
  // otherwise start at the dashboard rather than at a "Not allowed" page.
  const destinationFor = (role) => (remembered && canOpen(role, remembered) ? remembered : "/dashboard");

  const [form, setForm] = useState({ username: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (user) {
    return <Navigate to={destinationFor(user.role)} replace />;
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    // Clear a field's message as soon as the user starts fixing it.
    if (fieldErrors[e.target.name]) setFieldErrors({ ...fieldErrors, [e.target.name]: "" });
  };

  const validate = () => {
    const next = {};
    if (!form.username.trim()) next.username = "Enter your username";
    if (!form.password) next.password = "Enter your password";
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      const signedIn = await login(form.username.trim(), form.password);
      navigate(destinationFor(signedIn.role), { replace: true });
    } catch (err) {
      // 429 from the rate limiter carries its own sentence; so does 401.
      setError(apiMessage(err, "Sign-in failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box sx={{ display: "grid", placeItems: "center", minHeight: "100vh", p: 2 }}>
      <Card sx={{ width: "100%", maxWidth: 420 }} elevation={3}>
        <CardContent sx={{ p: 4 }}>
          <Stack alignItems="center" spacing={1} sx={{ mb: 3 }}>
            <LocalHospitalIcon color="primary" sx={{ fontSize: 44 }} />
            <Typography variant="h5">Hospital Management</Typography>
            <Typography variant="body2" color="text.secondary">
              Sign in to continue
            </Typography>
          </Stack>

          {expired && !error && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Your session has ended. Sign in again to continue where you left off.
            </Alert>
          )}

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {/* noValidate: the browser's own "fill out this field" bubbles are
              replaced by messages under each field, the same as every other
              form in the app. */}
          <form onSubmit={handleSubmit} noValidate>
            <Stack spacing={2}>
              <TextField
                name="username"
                label="Username"
                value={form.username}
                onChange={handleChange}
                autoComplete="username"
                autoFocus
                required
                fullWidth
                error={Boolean(fieldErrors.username)}
                helperText={fieldErrors.username}
                inputProps={{ maxLength: 40 }}
              />
              <TextField
                name="password"
                label="Password"
                type="password"
                value={form.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
                fullWidth
                error={Boolean(fieldErrors.password)}
                helperText={fieldErrors.password}
                inputProps={{ maxLength: 128 }}
              />
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting}
                fullWidth
              >
                {submitting ? "Signing in..." : "Sign In"}
              </Button>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
}
