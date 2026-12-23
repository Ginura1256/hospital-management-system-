import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Box, CircularProgress } from "@mui/material";
import { useAuth } from "./AuthContext";
import Forbidden from "../pages/Forbidden";

export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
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
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Signed in but the wrong role: say so, rather than quietly sending them to
  // the dashboard and leaving them to wonder where the page went.
  if (roles?.length && !roles.includes(user.role)) {
    return <Forbidden />;
  }

  return <Outlet />;
}
