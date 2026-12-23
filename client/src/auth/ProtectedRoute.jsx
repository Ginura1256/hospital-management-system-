import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Box, CircularProgress } from "@mui/material";
import { useAuth } from "./AuthContext";
import Forbidden from "../pages/Forbidden";

export default function ProtectedRoute({ roles }) {
  const { user, loading, signedOut } = useAuth();
  const location = useLocation();

  // Without this gate the login page flashes while /auth/me is still in flight.
  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!user) {
    // After a sign-out, no return address: the next person starts at their
    // own dashboard. Otherwise (opening a bookmarked page while signed out)
    // remember it, and the login page returns there if the role allows.
    return <Navigate to="/login" replace state={signedOut ? undefined : { from: location }} />;
  }

  // Signed in but the wrong role: say so, rather than quietly sending them to
  // the dashboard and leaving them to wonder where the page went.
  if (roles?.length && !roles.includes(user.role)) {
    return <Forbidden />;
  }

  return <Outlet />;
}
