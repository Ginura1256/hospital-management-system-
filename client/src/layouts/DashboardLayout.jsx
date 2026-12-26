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
        <Toolbar sx={{ gap: { xs: 1, sm: 0 } }}>
          {/* The menu collapses behind this button below 900 px (phones and
              upright tablets). From 900 px up the menu is always shown. */}
          <IconButton
            color="inherit"
            edge="start"
            aria-label="Open menu"
            onClick={() => setMobileOpen(!mobileOpen)}
            sx={{ mr: { sm: 2 }, display: { md: "none" } }}
          >
            <MenuIcon />
          </IconButton>

          {/* minWidth 0 lets the title shrink, so it can never push the role
              badge and Logout off a narrow screen. Phones get a short title. */}
          <Typography variant="h6" noWrap sx={{ flexGrow: 1, minWidth: 0 }}>
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
              Hospital Management System
            </Box>
            <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
              HMS
            </Box>
          </Typography>

          <Chip
            label={ROLE_LABELS[user?.role] ?? user?.role}
            size="small"
            sx={{ mr: { xs: 0, sm: 2 }, bgcolor: "rgba(255,255,255,0.18)", color: "#fff", flexShrink: 0 }}
          />
          <Typography variant="body2" noWrap sx={{ mr: 2, display: { xs: "none", md: "block" } }}>
            {user?.name}
          </Typography>
          {/* An icon on phones, where the word would crowd the bar. */}
          <IconButton color="inherit" aria-label="Logout" onClick={handleLogout} sx={{ display: { xs: "inline-flex", sm: "none" } }}>
            <LogoutIcon />
          </IconButton>
          <Button
            color="inherit"
            startIcon={<LogoutIcon />}
            onClick={handleLogout}
            sx={{ display: { xs: "none", sm: "inline-flex" }, flexShrink: 0 }}
          >
            Logout
          </Button>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: "block", md: "none" },
            "& .MuiDrawer-paper": { width: DRAWER_WIDTH, boxSizing: "border-box" },
          }}
        >
          <Sidebar role={user?.role} onNavigate={() => setMobileOpen(false)} />
        </Drawer>

        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": { width: DRAWER_WIDTH, boxSizing: "border-box" },
          }}
        >
          <Sidebar role={user?.role} />
        </Drawer>
      </Box>

      {/* minWidth 0 is what keeps wide content (tables) from stretching the
          whole page past the screen edge; wide content now scrolls inside
          its own box instead. Phones get tighter padding. */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          p: { xs: 2, sm: 3 },
          minHeight: "100vh",
        }}
      >
        <Toolbar />
        <Outlet />
      </Box>

      <Snackbar open={idleNotice} autoHideDuration={6000} onClose={() => setIdleNotice(false)}>
        <Alert severity="info">Logged out after 30 minutes of inactivity.</Alert>
      </Snackbar>
    </Box>
  );
}
