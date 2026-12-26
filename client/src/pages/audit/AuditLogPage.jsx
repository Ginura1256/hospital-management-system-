import { useMemo, useState } from "react";
import { Button, Chip, MenuItem, Paper, Stack, TextField, Tooltip } from "@mui/material";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import useResourceList from "../../hooks/useResourceList";
import useDebounce from "../../hooks/useDebounce";
import { auditLogsApi } from "../../api/resources";

// Mirrors server/constants/audit.js, for the filter menus only. An unknown
// value is rejected by the server's validator, so drift here shows up as an
// error rather than a silently empty list.
const ACTIONS = [
  "login", "logout", "create", "update", "deactivate", "view", "finalize", "addendum",
  "reschedule", "status_change", "cancel", "collect", "result", "restock", "dispense",
  "sync", "payment", "discount", "void", "export", "access_denied",
];
const ENTITIES = [
  "auth", "department", "doctor", "patient", "appointment", "medical_record", "lab_test",
  "lab_request", "medicine", "dispensing", "invoice", "employee", "report", "audit_log",
  "dashboard", "other",
];
const OUTCOMES = ["success", "denied", "failed"];

const OUTCOME_COLOR = { success: "success", denied: "warning", failed: "error" };

const label = (v) => String(v || "").replace(/_/g, " ");

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const columns = [
  {
    field: "timestamp",
    headerName: "When (Colombo)",
    width: 190,
    valueFormatter: (v) => (v ? timeFormatter.format(new Date(v)) : ""),
  },
  {
    field: "username",
    headerName: "User",
    width: 140,
    valueGetter: (v, row) => v || (row.user ? "(unknown)" : "anonymous"),
  },
  { field: "role", headerName: "Role", width: 110, valueFormatter: (v) => v || "—" },
  { field: "action", headerName: "Action", width: 130, valueFormatter: (v) => label(v) },
  { field: "entity", headerName: "Entity", width: 130, valueFormatter: (v) => label(v) },
  {
    field: "summary",
    headerName: "Summary",
    flex: 1,
    minWidth: 240,
    renderCell: ({ value }) => (
      <Tooltip title={value || ""} placement="top-start">
        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{value}</span>
      </Tooltip>
    ),
  },
  {
    field: "outcome",
    headerName: "Outcome",
    width: 110,
    renderCell: ({ value }) => (
      <Chip size="small" label={value} color={OUTCOME_COLOR[value] || "default"} variant="outlined" />
    ),
  },
  { field: "ip", headerName: "IP", width: 130 },
];

// Read only. There is no edit, delete or export button, and the API offers no
// endpoint that would make one work: the log is append-only end to end.
export default function AuditLogPage() {
  const [filters, setFilters] = useState({
    username: "",
    action: "",
    entity: "",
    outcome: "",
    from: "",
    to: "",
  });

  const username = useDebounce(filters.username.trim().toLowerCase(), 400);

  const extraParams = useMemo(() => {
    const p = { ...filters, username };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v));
  }, [filters, username]);

  const list = useResourceList(auditLogsApi, { extraParams });

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const filtering = Object.keys(extraParams).length > 0;

  const select = (key, text, options) => (
    <TextField select size="small" label={text} value={filters[key]} onChange={set(key)} sx={{ minWidth: 150 }}>
      <MenuItem value="">All</MenuItem>
      {options.map((o) => (
        <MenuItem key={o} value={o} sx={{ textTransform: "capitalize" }}>
          {label(o)}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <>
      <PageHeader
        title="Audit Log"
        subtitle="Every sign-in, change, record view, export and refused request, newest first. Entries cannot be edited or deleted."
      />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", lg: "row" }} spacing={2} flexWrap="wrap" useFlexGap>
          <TextField size="small" label="Username" value={filters.username} onChange={set("username")} />
          {select("action", "Action", ACTIONS)}
          {select("entity", "Entity", ENTITIES)}
          {select("outcome", "Outcome", OUTCOMES)}
          <TextField
            size="small"
            type="date"
            label="From"
            value={filters.from}
            onChange={set("from")}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            size="small"
            type="date"
            label="To"
            value={filters.to}
            onChange={set("to")}
            InputLabelProps={{ shrink: true }}
          />
          <Button
            disabled={!filtering}
            onClick={() => setFilters({ username: "", action: "", entity: "", outcome: "", from: "", to: "" })}
          >
            Clear
          </Button>
        </Stack>
      </Paper>

      <ErrorState message={list.error} onRetry={list.reload} />

      <DataTable
        mobileTitle="summary"
        rows={list.rows}
        error={list.error}
        columns={columns}
        loading={list.loading}
        rowCount={list.rowCount}
        paginationModel={list.paginationModel}
        onPaginationModelChange={list.setPaginationModel}
        emptyTitle={filtering ? "No entries match these filters" : "No entries yet"}
        emptyMessage={filtering ? "Widen the date range or clear a filter." : undefined}
      />
    </>
  );
}
