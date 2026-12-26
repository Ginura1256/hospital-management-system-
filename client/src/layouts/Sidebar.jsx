import { List, ListItemButton, ListItemIcon, ListItemText, Toolbar, Divider } from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import { navForRole } from "../config/navByRole";

// onNavigate lets the collapsible menu on phones and tablets close itself once
// a page is chosen, instead of staying open over the page just opened.
export default function Sidebar({ role, onNavigate }) {
  const items = navForRole(role);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <>
      <Toolbar />
      <Divider />
      <List>
        {items.map(({ label, to, icon: Icon }) => (
          <ListItemButton
            key={to}
            selected={pathname === to}
            onClick={() => {
              navigate(to);
              onNavigate?.();
            }}
          >
            <ListItemIcon>
              <Icon />
            </ListItemIcon>
            <ListItemText primary={label} />
          </ListItemButton>
        ))}
      </List>
    </>
  );
}
