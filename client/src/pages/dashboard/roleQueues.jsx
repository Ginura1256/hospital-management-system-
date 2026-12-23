import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Button, Chip, ListItem, ListItemButton, ListItemText, Stack } from "@mui/material";
import WorkQueue, { useQueue } from "./WorkQueue";
import BedDialog from "../admissions/BedDialog";
import {
  admissionsApi,
  appointmentsApi,
  auditLogsApi,
  invoicesApi,
  labRequestsApi,
  pharmacyApi,
  reportsApi,
} from "../../api/resources";
import { apiMessage } from "../../api/client";
import { today } from "../../utils/dates";
import { formatCents } from "../../utils/money";

// Every queue calls only endpoints its role is allowed to use (see the
// QUEUES table at the bottom). A queue that called a forbidden endpoint would
// write an access-denied entry to the audit log on every dashboard load.

const label = (v) => String(v || "").replace(/_/g, " ");
const person = (p) => (p ? `${p.firstName || ""} ${p.lastName || ""}`.trim() : "Unknown patient");

const APPT_COLOR = { scheduled: "default", checked_in: "warning", completed: "success", cancelled: "default", no_show: "default" };

function StatusChip({ status, color }) {
  return <Chip size="small" variant="outlined" color={color || "default"} label={label(status)} sx={{ textTransform: "capitalize" }} />;
}

// A row action (check in, collect) with its own busy state. A failure is shown
// above the list and the list is reloaded either way, so it never shows a
// state the server does not have.
function useRowAction(reload) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const run = async (id, fn) => {
    setBusyId(id);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(apiMessage(err, "That did not work"));
    } finally {
      setBusyId(null);
      reload();
    }
  };

  return { busyId, error, clearError: () => setError(""), run };
}

function ActionError({ action }) {
  if (!action.error) return null;
  return (
    <Alert severity="error" onClose={action.clearError} sx={{ m: 1 }}>
      {action.error}
    </Alert>
  );
}

// ------------------------------------------------------------ appointments

// Receptionist: today's schedule with check-in. Nurse: the same list, read only
// (a nurse cannot change an appointment's status).
function TodaySchedule({ canCheckIn }) {
  const day = today();
  const queue = useQueue(async () => {
    const res = await appointmentsApi.list({ date: day, limit: 50 });
    // Still to come or in the building; finished and cancelled visits are history.
    return res.items.filter((a) => a.status === "scheduled" || a.status === "checked_in").slice(0, 8);
  });

  return (
    <WorkQueue
      title="Today's schedule"
      subheader="Scheduled and checked-in visits"
      queue={queue}
      emptyText="No more visits today"
      viewAllTo={`/appointments?date=${day}`}
    >
      {(items, reload) => <ScheduleRows items={items} reload={reload} canCheckIn={canCheckIn} />}
    </WorkQueue>
  );
}

function ScheduleRows({ items, reload, canCheckIn }) {
  const action = useRowAction(reload);
  return (
    <>
      <ActionError action={action} />
      {items.map((a) => (
        <ListItem
          key={a._id}
          divider
          secondaryAction={
            canCheckIn && a.status === "scheduled" ? (
              <Button
                size="small"
                variant="outlined"
                disabled={action.busyId === a._id}
                onClick={() => action.run(a._id, () => appointmentsApi.setStatus(a._id, "checked_in"))}
              >
                {action.busyId === a._id ? "…" : "Check in"}
              </Button>
            ) : (
              <StatusChip status={a.status} color={APPT_COLOR[a.status]} />
            )
          }
        >
          <ListItemText
            primary={`${a.startTime}  ${person(a.patient)}`}
            secondary={a.doctor?.user?.name || ""}
            primaryTypographyProps={{ noWrap: true }}
          />
        </ListItem>
      ))}
    </>
  );
}

// Doctor: own patients today (the server limits the list to them), checked-in
// first because those are waiting now.
const DOCTOR_ORDER = { checked_in: 0, scheduled: 1, completed: 2 };

function MyPatientsToday() {
  const day = today();
  const queue = useQueue(async () => {
    const res = await appointmentsApi.list({ date: day, limit: 50 });
    return res.items
      .filter((a) => a.status in DOCTOR_ORDER)
      .sort((x, y) => DOCTOR_ORDER[x.status] - DOCTOR_ORDER[y.status] || x.startTime.localeCompare(y.startTime))
      .slice(0, 8);
  });

  return (
    <WorkQueue
      title="My patients today"
      subheader="Checked-in patients first"
      queue={queue}
      emptyText="No patients booked with you today"
      viewAllTo={`/appointments?date=${day}`}
    >
      {(items) =>
        items.map((a) => (
          <ListItem
            key={a._id}
            divider
            secondaryAction={
              a.status === "checked_in" ? (
                <Button size="small" variant="contained" component={RouterLink} to={`/consultations/${a._id}`}>
                  Start consultation
                </Button>
              ) : (
                <StatusChip status={a.status} color={APPT_COLOR[a.status]} />
              )
            }
          >
            <ListItemText primary={`${a.startTime}  ${person(a.patient)}`} secondary={a.patient?.patientId} />
          </ListItem>
        ))
      }
    </WorkQueue>
  );
}

// Nurse: checked-in patients, each opening the consultation for vitals.
function WaitingForVitals() {
  const day = today();
  const queue = useQueue(async () => {
    const res = await appointmentsApi.list({ date: day, status: "checked_in", limit: 8 });
    return res.items;
  });

  return (
    <WorkQueue
      title="Waiting for vitals"
      subheader="Checked in today"
      queue={queue}
      emptyText="Nobody is waiting"
      viewAllTo={`/appointments?date=${day}&status=checked_in`}
    >
      {(items) =>
        items.map((a) => (
          <ListItemButton key={a._id} divider component={RouterLink} to={`/consultations/${a._id}`}>
            <ListItemText
              primary={`${a.startTime}  ${person(a.patient)}`}
              secondary={`${a.doctor?.user?.name || ""} · record vitals`}
            />
          </ListItemButton>
        ))
      }
    </WorkQueue>
  );
}

// ---------------------------------------------------------------- laboratory

// Doctor: the latest results on the doctor's own orders (the server limits
// the list to them). There is no "reviewed" flag, so these are simply the
// newest, not the unread.
function ResultsBack() {
  const queue = useQueue(async () => {
    const res = await labRequestsApi.list({ status: "resulted", limit: 100 });
    return [...res.items]
      .sort((x, y) => String(y.resultedAt).localeCompare(String(x.resultedAt)))
      .slice(0, 6);
  });

  const FLAG = { normal: "success", abnormal: "warning", critical: "error" };

  return (
    <WorkQueue title="Latest results" subheader="On tests you ordered" queue={queue} emptyText="No results yet">
      {(items) =>
        items.map((r) => (
          <ListItemButton key={r._id} divider component={RouterLink} to={`/records/${r.medicalRecord}`}>
            <ListItemText
              primary={`${r.test?.name || "Test"} · ${person(r.patient)}`}
              secondary={r.resultedAt ? new Date(r.resultedAt).toLocaleDateString("en-GB") : ""}
              primaryTypographyProps={{ noWrap: true }}
            />
            {r.flag && <Chip size="small" color={FLAG[r.flag] || "default"} label={r.flag} sx={{ ml: 1 }} />}
          </ListItemButton>
        ))
      }
    </WorkQueue>
  );
}

// Lab: next samples to collect, urgent first (the server sorts that way).
function LabNext() {
  const queue = useQueue(async () => (await labRequestsApi.list({ status: "requested", limit: 6 })).items);

  return (
    <WorkQueue title="Next to collect" subheader="Urgent first" queue={queue} emptyText="No samples waiting" viewAllTo="/lab/worklist">
      {(items, reload) => <CollectRows items={items} reload={reload} />}
    </WorkQueue>
  );
}

function CollectRows({ items, reload }) {
  const action = useRowAction(reload);
  return (
    <>
      <ActionError action={action} />
      {items.map((r) => (
        <ListItem
          key={r._id}
          divider
          secondaryAction={
            <Button
              size="small"
              variant="outlined"
              disabled={action.busyId === r._id}
              onClick={() => action.run(r._id, () => labRequestsApi.collect(r._id))}
            >
              {action.busyId === r._id ? "…" : "Collect"}
            </Button>
          }
        >
          <ListItemText
            primary={
              <Stack direction="row" spacing={1} alignItems="center" component="span">
                <span>{r.test?.name || "Test"}</span>
                {r.priority === "urgent" && <Chip size="small" color="error" label="urgent" />}
              </Stack>
            }
            secondary={`${person(r.patient)} · ${r.patient?.patientId || ""}`}
          />
        </ListItem>
      ))}
    </>
  );
}

function LabAwaitingResult() {
  const queue = useQueue(async () => (await labRequestsApi.list({ status: "sample_collected", limit: 6 })).items);

  return (
    <WorkQueue
      title="Awaiting result"
      subheader="Sample collected"
      queue={queue}
      emptyText="No samples waiting for a result"
      viewAllTo="/lab/worklist?status=sample_collected"
    >
      {(items) =>
        items.map((r) => (
          <ListItemButton key={r._id} divider component={RouterLink} to="/lab/worklist?status=sample_collected">
            <ListItemText primary={r.test?.name || "Test"} secondary={`${person(r.patient)} · ${r.patient?.patientId || ""}`} />
            {r.priority === "urgent" && <Chip size="small" color="error" label="urgent" />}
          </ListItemButton>
        ))
      }
    </WorkQueue>
  );
}

// ------------------------------------------------------------------ pharmacy

function PharmacyWaiting() {
  const queue = useQueue(async () => (await pharmacyApi.queue({ limit: 6 })).items);

  return (
    <WorkQueue title="Waiting to dispense" queue={queue} emptyText="Every prescription has been dispensed" viewAllTo="/pharmacy/queue">
      {(items) =>
        items.map((rec) => {
          const pending = rec.prescriptions.filter((p) => !p.dispensed).length;
          return (
            <ListItemButton key={rec._id} divider component={RouterLink} to="/pharmacy/queue">
              <ListItemText primary={person(rec.patient)} secondary={`${rec.patient?.patientId || ""} · ${rec.doctorName || ""}`} />
              <Chip size="small" color="warning" label={`${pending} to dispense`} />
            </ListItemButton>
          );
        })
      }
    </WorkQueue>
  );
}

// Pharmacist and admin: expired first, then expiring, then low stock.
function StockAlerts() {
  const queue = useQueue(async () => {
    const a = await pharmacyApi.alerts();
    const rows = [
      ...a.expired.map((m) => ({ m, kind: "Expired", color: "error" })),
      ...a.expiringSoon.map((m) => ({ m, kind: "Expiring", color: "warning" })),
      ...a.lowStock.map((m) => ({ m, kind: "Low stock", color: "warning" })),
    ];
    return rows.slice(0, 8);
  });

  return (
    <WorkQueue title="Stock alerts" subheader="Expired first" queue={queue} emptyText="No stock problems" viewAllTo="/pharmacy/medicines">
      {(items) =>
        items.map(({ m, kind, color }) => (
          <ListItemButton key={`${kind}-${m._id}`} divider component={RouterLink} to="/pharmacy/medicines">
            <ListItemText
              primary={`${m.name} ${m.strength || ""}`.trim()}
              secondary={kind === "Low stock" ? `${m.quantity} left, reorder at ${m.reorderLevel}` : `Expires ${m.expiryDate}`}
            />
            <Chip size="small" color={color} variant={kind === "Low stock" ? "outlined" : "filled"} label={kind} />
          </ListItemButton>
        ))
      }
    </WorkQueue>
  );
}

// ------------------------------------------------------------------- billing

// Receptionist: newest open bills. Accountant: largest balances first.
function OpenInvoices({ largestFirst }) {
  const queue = useQueue(async () => {
    const res = await invoicesApi.list({ status: "open", limit: largestFirst ? 100 : 6 });
    const items = largestFirst ? [...res.items].sort((x, y) => y.balance - x.balance) : res.items;
    return items.slice(0, 6);
  });

  return (
    <WorkQueue
      title={largestFirst ? "Largest open balances" : "Open invoices"}
      subheader="Unpaid or part paid"
      queue={queue}
      emptyText="No open invoices"
      viewAllTo="/billing?status=open"
    >
      {(items) =>
        items.map((inv) => (
          <ListItemButton key={inv._id} divider component={RouterLink} to={`/billing/${inv._id}`}>
            <ListItemText primary={`${inv.invoiceNo} · ${person(inv.patient)}`} secondary={inv.status === "partial" ? "Part paid" : "Unpaid"} />
            <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{formatCents(inv.balance)}</span>
          </ListItemButton>
        ))
      }
    </WorkQueue>
  );
}

function TodaysPayments() {
  const day = today();
  const queue = useQueue(async () => (await reportsApi.revenue.list({ from: day, to: day, limit: 6 })).items);

  return (
    <WorkQueue
      title="Today's payments"
      queue={queue}
      emptyText="No payments yet today"
      viewAllTo={`/reports?tab=revenue&from=${day}&to=${day}`}
    >
      {(items) =>
        items.map((p) => (
          <ListItem key={p.receiptNo} divider>
            <ListItemText primary={`${p.receiptNo} · ${p.invoiceNo}`} secondary={`${p.patient} · ${label(p.method)} · ${p.date.slice(11)}`} />
            <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{formatCents(p.amount)}</span>
          </ListItem>
        ))
      }
    </WorkQueue>
  );
}

// --------------------------------------------------------------------- admin

function RefusedToday() {
  const day = today();
  const queue = useQueue(async () => (await auditLogsApi.list({ outcome: "denied", from: day, to: day, limit: 6 })).items);

  const time = (ts) =>
    new Date(ts).toLocaleTimeString("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit" });

  return (
    <WorkQueue
      title="Refused requests today"
      subheader="From the audit log"
      queue={queue}
      emptyText="Nothing was refused today"
      viewAllTo="/audit"
    >
      {(items) =>
        items.map((e) => (
          <ListItem key={e._id} divider>
            <ListItemText
              primary={e.summary}
              secondary={`${time(e.timestamp)} · ${e.username || "anonymous"}${e.role ? ` (${e.role})` : ""}`}
              primaryTypographyProps={{ noWrap: true }}
            />
          </ListItem>
        ))
      }
    </WorkQueue>
  );
}

// ---------------------------------------------------------------- admissions

// Receptionist: requests waiting for a bed, urgent first (the server sorts
// that way), each with Admit, which opens the same bed picker as the page.
function WaitingForBed() {
  const queue = useQueue(async () => (await admissionsApi.list({ status: "requested", limit: 6 })).items);
  const [admitting, setAdmitting] = useState(null);

  return (
    <>
      <WorkQueue
        title="Waiting for a bed"
        subheader="Urgent first"
        queue={queue}
        emptyText="No admission requests waiting"
        viewAllTo="/admissions?status=requested"
      >
        {(items) =>
          items.map((a) => (
            <ListItem
              key={a._id}
              divider
              secondaryAction={
                <Button size="small" variant="outlined" onClick={() => setAdmitting(a)}>
                  Admit
                </Button>
              }
            >
              <ListItemText
                primary={
                  <Stack direction="row" spacing={1} alignItems="center" component="span">
                    <span>{person(a.patient)}</span>
                    {a.urgency === "urgent" && <Chip size="small" color="error" label="urgent" />}
                  </Stack>
                }
                secondary={`${a.admissionNo} · ${a.doctor?.user?.name || ""}${a.wardType ? ` · ${label(a.wardType)} ward` : ""}`}
              />
            </ListItem>
          ))
        }
      </WorkQueue>
      <BedDialog
        open={Boolean(admitting)}
        mode="admit"
        admission={admitting}
        onClose={() => setAdmitting(null)}
        onDone={() => {
          setAdmitting(null);
          queue.reload();
        }}
      />
    </>
  );
}

// Nurse: discharges a doctor has ordered, waiting for the ward to complete.
function DischargesToComplete() {
  const queue = useQueue(async () => (await admissionsApi.list({ status: "discharge_ordered", limit: 6 })).items);

  return (
    <WorkQueue
      title="Discharges to complete"
      subheader="Ordered by a doctor"
      queue={queue}
      emptyText="No discharges waiting"
      viewAllTo="/admissions?status=discharge_ordered"
    >
      {(items, reload) => <DischargeRows items={items} reload={reload} />}
    </WorkQueue>
  );
}

function DischargeRows({ items, reload }) {
  const action = useRowAction(reload);
  return (
    <>
      <ActionError action={action} />
      {items.map((a) => (
        <ListItem
          key={a._id}
          divider
          secondaryAction={
            <Button
              size="small"
              variant="outlined"
              disabled={action.busyId === a._id}
              onClick={() => action.run(a._id, () => admissionsApi.discharge(a._id))}
            >
              {action.busyId === a._id ? "…" : "Discharge"}
            </Button>
          }
        >
          <ListItemText
            primary={person(a.patient)}
            secondary={`${a.currentWard?.name || ""} ${a.currentBed?.label || ""} · ${a.admissionNo}`}
          />
        </ListItem>
      ))}
    </>
  );
}

// Doctor: own patients in a bed (the "mine" filter uses the doctor's profile).
function MyInpatients() {
  const queue = useQueue(async () => {
    const res = await admissionsApi.list({ mine: "true", limit: 50 });
    return res.items.filter((a) => a.status === "admitted" || a.status === "discharge_ordered").slice(0, 6);
  });

  return (
    <WorkQueue title="My inpatients" queue={queue} emptyText="None of your patients are admitted" viewAllTo="/admissions?status=admitted">
      {(items) =>
        items.map((a) => (
          <ListItemButton key={a._id} divider component={RouterLink} to="/admissions?status=admitted">
            <ListItemText primary={person(a.patient)} secondary={`${a.currentWard?.name || ""} ${a.currentBed?.label || ""} · ${a.admissionNo}`} />
            {a.status === "discharge_ordered" && <Chip size="small" variant="outlined" label="leaving" />}
          </ListItemButton>
        ))
      }
    </WorkQueue>
  );
}

// ------------------------------------------------------------------ the table

// Which queues each role sees, and the endpoints behind them:
//   admin        /pharmacy/alerts, /audit-logs
//   doctor       /appointments, /lab-requests, /admissions?mine
//   nurse        /appointments, /admissions (+ discharge)
//   receptionist /appointments (+ status change), /invoices, /admissions (+ admit)
//   lab          /lab-requests (+ collect)
//   pharmacist   /pharmacy/prescriptions, /pharmacy/alerts
//   accountant   /invoices, /reports/revenue
export const QUEUES = {
  admin: [StockAlerts, RefusedToday],
  doctor: [MyPatientsToday, ResultsBack, MyInpatients],
  nurse: [WaitingForVitals, DischargesToComplete, () => <TodaySchedule canCheckIn={false} />],
  receptionist: [() => <TodaySchedule canCheckIn />, WaitingForBed, () => <OpenInvoices largestFirst={false} />],
  lab: [LabNext, LabAwaitingResult],
  pharmacist: [PharmacyWaiting, StockAlerts],
  accountant: [() => <OpenInvoices largestFirst />, TodaysPayments],
};
