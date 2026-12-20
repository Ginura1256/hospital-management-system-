import { createTheme } from "@mui/material/styles";

const theme = createTheme({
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

export default theme;
