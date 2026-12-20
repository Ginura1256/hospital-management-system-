import { List, ListItemButton, ListItemIcon, ListItemText, Toolbar, Divider } from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import { navForRole } from "../config/navByRole";

export default function Sidebar({ role }) {
  const items = navForRole(role);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <>
      <Toolbar />
      <Divider />
      <List>
        {items.map(({ label, to, icon: Icon }) => (
          <ListItemButton key={to} selected={pathname === to} onClick={() => navigate(to)}>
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
