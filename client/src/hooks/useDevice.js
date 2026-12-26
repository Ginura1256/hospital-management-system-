import { useMediaQuery, useTheme } from "@mui/material";

// Screen size, not device type: phones and tablets vary too much to identify,
// and a desktop window made narrow should adapt the same way.
//   phone    under 600 px        card lists, compact layout
//   tablet   600 to 899 px       collapsible menu, normal tables
//   desktop  900 px and wider    the full layout
export default function useDevice() {
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down("sm"));
  const isCompact = useMediaQuery(theme.breakpoints.down("md"));
  return { isPhone, isTablet: isCompact && !isPhone, isCompact, isDesktop: !isCompact };
}
