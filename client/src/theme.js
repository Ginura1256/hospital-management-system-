import { createTheme } from "@mui/material/styles";

const base = createTheme({
  palette: {
    primary: { main: "#0d6e6e" },
    secondary: { main: "#4a5568" },
    background: { default: "#f4f6f8" },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
  },
});

const phone = base.breakpoints.down("sm"); // under 600 px
const compact = base.breakpoints.down("md"); // under 900 px
// A finger, not a mouse. Desktops with a mouse report "fine" and are unaffected.
const touch = "@media (pointer: coarse)";

// Everything below only applies to small screens or touch input. From 900 px
// with a mouse, the app looks exactly as it did.
const theme = createTheme(base, {
  components: {
    MuiDialog: {
      styleOverrides: {
        // Desktop dialogs keep wide side margins; on a phone those margins
        // leave a cramped column, so dialogs use nearly the whole width and
        // scroll inside when tall.
        paper: {
          [phone]: {
            margin: base.spacing(1.5),
            width: `calc(100% - ${base.spacing(3)})`,
            maxWidth: `calc(100% - ${base.spacing(3)})`,
            maxHeight: `calc(100% - ${base.spacing(3)})`,
          },
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        // Two long buttons side by side do not fit a phone; let them wrap.
        root: { [phone]: { flexWrap: "wrap", gap: base.spacing(1) } },
      },
    },
    MuiTable: {
      styleOverrides: {
        // Detail tables (invoice lines, prescriptions, results) scroll
        // sideways inside their own box on small screens instead of making
        // the whole page wider than the screen.
        root: {
          [compact]: {
            display: "block",
            overflowX: "auto",
            whiteSpace: "nowrap",
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        // Small icon buttons are about 30 px; a fingertip needs about 40.
        sizeSmall: { [touch]: { padding: base.spacing(1.25) } },
      },
    },
    MuiButton: {
      styleOverrides: {
        sizeSmall: { [touch]: { minHeight: 36 } },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: { [touch]: { minHeight: 48 } },
      },
    },
  },
});

export default theme;
