import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Button, Paper, Stack, Tab, Tabs, TextField } from "@mui/material";
import PageHeader from "../../components/PageHeader";
import { useAuth } from "../../auth/AuthContext";
import { reportsFor } from "../../config/permissions";
import { today, addDays } from "../../utils/dates";
import ReportPanel from "./ReportPanel";

const TITLES = { patients: "Patients", appointments: "Appointments", revenue: "Revenue" };

// The same rules the server applies. Checked here so the user is told before a
// request is sent; the server checks again regardless.
const MAX_RANGE_DAYS = 366;

function rangeProblem(from, to) {
  if (!from || !to) return "Choose both dates.";
  if (from > to) return "The start date must be on or before the end date.";
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
  if (days > MAX_RANGE_DAYS) return `A report can cover at most ${MAX_RANGE_DAYS} days.`;
  return "";
}

export default function ReportsPage() {
  const { user } = useAuth();
  // Only the reports this role may open become tabs. The route itself is open
  // to any role with at least one, and the server refuses the rest.
  const available = reportsFor(user?.role);

  // A dashboard card can open a specific report and range, for example
  // ?tab=revenue&from=2026-12-01&to=2026-12-23. A tab this role does not have,
  // or a date that is not a date, is ignored in favour of the defaults.
  const [params] = useSearchParams();
  const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const linkTab = params.get("tab");

  const [tab, setTab] = useState(available.includes(linkTab) ? linkTab : available[0]);
  // Default: the last seven days, today included.
  const [from, setFrom] = useState(isDate(params.get("from")) ? params.get("from") : addDays(today(), -6));
  const [to, setTo] = useState(isDate(params.get("to")) ? params.get("to") : today());

  const problem = rangeProblem(from, to);

  const quick = (days) => {
    setTo(today());
    setFrom(addDays(today(), -(days - 1)));
  };

  return (
    <>
      <PageHeader title="Reports" subtitle="Summaries for a date range, with the rows behind them" />

      <Paper variant="outlined" sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_e, value) => setTab(value)} variant="scrollable">
          {available.map((type) => (
            <Tab key={type} value={type} label={TITLES[type]} />
          ))}
        </Tabs>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
          <TextField
            label="From"
            type="date"
            size="small"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: to || undefined }}
            error={Boolean(problem) && from > to}
          />
          <TextField
            label="To"
            type="date"
            size="small"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            InputLabelProps={{ shrink: true }}
            inputProps={{ min: from || undefined }}
            error={Boolean(problem) && from > to}
          />
          <Stack direction="row" spacing={1}>
            <Button size="small" onClick={() => quick(7)}>
              7 days
            </Button>
            <Button size="small" onClick={() => quick(30)}>
              30 days
            </Button>
            <Button size="small" onClick={() => quick(90)}>
              90 days
            </Button>
          </Stack>
        </Stack>
      </Paper>

      {problem ? (
        <Alert severity="warning">{problem}</Alert>
      ) : (
        // keyed on the type so switching tabs starts a fresh panel at page 1
        tab && <ReportPanel key={tab} type={tab} from={from} to={to} />
      )}
    </>
  );
}
