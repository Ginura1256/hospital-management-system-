import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  Toolbar,
  Typography,
  Button,
  Chip,
  Snackbar,
  Alert,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import LogoutIcon from "@mui/icons-material/Logout";
import { useAuth } from "../auth/AuthContext";
import useIdleLogout from "../auth/useIdleLogout";
import { ROLE_LABELS } from "../config/navByRole";
import Sidebar from "./Sidebar";

const DRAWER_WIDTH = 240;

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [idleNotice, setIdleNotice] = useState(false);

  useIdleLogout(Boolean(user), async () => {
    await logout();
    setIdleNotice(true);
    navigate("/login", { replace: true });
  });

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <Box sx={{ display: "flex" }}>
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar>
          <IconButton
            color="inherit"
            edge="start"
            onClick={() => setMobileOpen(!mobileOpen)}
            sx={{ mr: 2, display: { sm: "none" } }}
          >
            <MenuIcon />
          </IconButton>

          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Hospital Management System
          </Typography>

          <Chip
            label={ROLE_LABELS[user?.role] ?? user?.role}
            size="small"
            sx={{ mr: 2, bgcolor: "rgba(255,255,255,0.18)", color: "#fff" }}
          />
          <Typography variant="body2" sx={{ mr: 2, display: { xs: "none", md: "block" } }}>
            {user?.name}
          </Typography>
          <Button color="inherit" startIcon={<LogoutIcon />} onClick={handleLogout}>
            Logout
          </Button>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { sm: DRAWER_WIDTH }, flexShrink: { sm: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: "block", sm: "none" },
            "& .MuiDrawer-paper": { width: DRAWER_WIDTH, boxSizing: "border-box" },
          }}
        >
          <Sidebar role={user?.role} />
        </Drawer>

        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: "none", sm: "block" },
            "& .MuiDrawer-paper": { width: DRAWER_WIDTH, boxSizing: "border-box" },
          }}
        >
          <Sidebar role={user?.role} />
        </Drawer>
      </Box>

      <Box component="main" sx={{ flexGrow: 1, p: 3, minHeight: "100vh" }}>
        <Toolbar />
        <Outlet />
      </Box>

      <Snackbar open={idleNotice} autoHideDuration={6000} onClose={() => setIdleNotice(false)}>
        <Alert severity="info">Logged out after 30 minutes of inactivity.</Alert>
      </Snackbar>
    </Box>
  );
}
