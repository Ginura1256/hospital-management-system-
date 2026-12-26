import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  TextField,
} from "@mui/material";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import ConfirmDialog from "../../components/ConfirmDialog";
import useResourceList from "../../hooks/useResourceList";
import { admissionsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import BedBoard from "./BedBoard";
import BedDialog from "./BedDialog";
import AdmissionRowActions from "./AdmissionRowActions";
import {
  ADMISSION_STATUS_META,
  ADMISSION_TABS,
  AdmissionStatusChip,
  WARD_TYPE_LABELS,
  formatInstant,
  personName,
} from "./admissionMeta";

const TABS = ["board", ...ADMISSION_TABS];

// Reasons to withdraw a request: operational, never clinical.
function CancelDialog({ open, admission, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setReason("");
      setError("");
    }
  }, [open]);

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      onDone(await admissionsApi.cancel(admission._id, reason.trim()));
    } catch (err) {
      setError(apiMessage(err, "Could not cancel the request"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>Cancel admission request {admission?.admissionNo}?</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Reason (optional)"
            placeholder="Patient declined, transferred to another hospital…"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            multiline
            minRows={2}
            inputProps={{ maxLength: 300 }}
            helperText="Kept on the admission. Do not enter clinical details here."
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Keep request
        </Button>
        <Button color="error" variant="contained" onClick={submit} disabled={saving}>
          {saving ? "Cancelling…" : "Cancel request"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function AdmissionsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();

  // ?status= from a dashboard card opens that list; otherwise the bed board.
  const linked = params.get("status");
  const [tab, setTab] = useState(TABS.includes(linked) ? linked : "board");

  const [board, setBoard] = useState([]);
  const [boardLoading, setBoardLoading] = useState(true);
  const [boardError, setBoardError] = useState("");

  const [dialog, setDialog] = useState(null); // { kind, row }
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [actionError, setActionError] = useState("");

  const loadBoard = useCallback(async () => {
    setBoardLoading(true);
    setBoardError("");
    try {
      setBoard(await admissionsApi.bedBoard());
    } catch (err) {
      setBoardError(apiMessage(err, "Could not load the bed board"));
    } finally {
      setBoardLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const extraParams = useMemo(() => (tab === "board" ? { status: "admitted" } : { status: tab }), [tab]);
  const list = useResourceList(admissionsApi, { extraParams });

  const refreshAll = () => {
    loadBoard();
    list.reload();
  };

  const changeTab = (value) => {
    setTab(value);
    const next = new URLSearchParams(params);
    if (value === "board") next.delete("status");
    else next.set("status", value);
    setParams(next, { replace: true });
  };

  const totals = board.reduce(
    (t, w) => ({ beds: t.beds + w.totals.beds, free: t.free + w.totals.free, occupied: t.occupied + w.totals.occupied }),
    { beds: 0, free: 0, occupied: 0 }
  );

  const done = (message) => {
    setDialog(null);
    setToast(message);
    refreshAll();
  };

  // The two one-click steps, behind a confirmation.
  const confirmStep = async () => {
    const { kind, row } = dialog;
    setBusy(true);
    setActionError("");
    try {
      if (kind === "orderDischarge") await admissionsApi.orderDischarge(row._id);
      else await admissionsApi.discharge(row._id);
      done(kind === "orderDischarge" ? `Discharge ordered for ${row.admissionNo}` : `${row.admissionNo} discharged; bed freed`);
    } catch (err) {
      setActionError(apiMessage(err, "That did not work"));
      setDialog(null);
      refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { field: "admissionNo", headerName: "Admission", width: 110 },
    {
      field: "patient",
      headerName: "Patient",
      flex: 1,
      minWidth: 180,
      sortable: false,
      valueGetter: (_v, row) => `${personName(row.patient)} (${row.patient?.patientId || "-"})`,
    },
    {
      field: "doctor",
      headerName: "Doctor",
      width: 180,
      sortable: false,
      valueGetter: (_v, row) => row.doctor?.user?.name || "-",
    },
    {
      field: "bed",
      headerName: tab === "requested" ? "Asked for" : "Ward / bed",
      width: 200,
      sortable: false,
      valueGetter: (_v, row) => {
        if (row.currentBed) return `${row.currentWard?.name || ""} ${row.currentBed.label}`;
        if (row.status === "requested") return row.wardType ? WARD_TYPE_LABELS[row.wardType] || row.wardType : "Any ward";
        const last = row.stays?.[row.stays.length - 1];
        return last ? `${last.wardName} ${last.bedLabel}` : "-";
      },
    },
    {
      field: "when",
      headerName: tab === "requested" ? "Requested" : tab === "discharged" ? "Discharged" : "Since",
      width: 140,
      sortable: false,
      valueGetter: (_v, row) =>
        formatInstant(
          row.status === "requested"
            ? row.requestedAt
            : row.status === "discharged"
              ? row.dischargedAt
              : row.status === "cancelled"
                ? row.cancelledAt
                : row.admittedAt
        ),
    },
    {
      field: "status",
      headerName: "Status",
      width: 170,
      sortable: false,
      renderCell: ({ row }) => (
        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ height: "100%" }}>
          <AdmissionStatusChip status={row.status} />
          {row.urgency === "urgent" && row.status === "requested" && <Chip size="small" color="error" label="urgent" />}
        </Stack>
      ),
    },
    {
      field: "actions",
      headerName: "",
      width: 140,
      sortable: false,
      renderCell: ({ row }) => (
        <AdmissionRowActions row={row} user={user} onAction={(kind, r) => setDialog({ kind, row: r })} />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Admissions"
        subtitle={
          boardLoading
            ? "Beds and inpatients"
            : `${totals.occupied} of ${totals.beds} beds occupied · ${totals.free} free`
        }
      />

      <Paper variant="outlined" sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_e, v) => changeTab(v)} variant="scrollable">
          <Tab value="board" label="Bed board" />
          {ADMISSION_TABS.map((s) => (
            <Tab key={s} value={s} label={ADMISSION_STATUS_META[s].label} />
          ))}
        </Tabs>
      </Paper>

      <ErrorState message={actionError} />

      {tab === "board" ? (
        <>
          <ErrorState message={boardError} onRetry={loadBoard} />
          <BedBoard wards={board} loading={boardLoading} />
        </>
      ) : (
        <>
          <ErrorState message={list.error} onRetry={list.reload} />
          <DataTable
        mobileTitle="patient"
            rows={list.rows}
            error={list.error}
            columns={columns}
            loading={list.loading}
            rowCount={list.rowCount}
            paginationModel={list.paginationModel}
            onPaginationModelChange={list.setPaginationModel}
            emptyTitle={`Nobody is ${tab === "requested" ? "waiting for a bed" : ADMISSION_STATUS_META[tab].label.toLowerCase()}`}
            emptyMessage={tab === "requested" ? "Doctors request admission from the consultation screen." : undefined}
          />
        </>
      )}

      <BedDialog
        open={dialog?.kind === "admit" || dialog?.kind === "transfer"}
        mode={dialog?.kind}
        admission={dialog?.row}
        onClose={() => setDialog(null)}
        onDone={(a) =>
          done(
            dialog.kind === "admit"
              ? `${a.admissionNo} admitted to ${a.currentWard?.name} ${a.currentBed?.label}`
              : `${a.admissionNo} moved to ${a.currentWard?.name} ${a.currentBed?.label}`
          )
        }
      />

      <CancelDialog
        open={dialog?.kind === "cancel"}
        admission={dialog?.row}
        onClose={() => setDialog(null)}
        onDone={(a) => done(`${a.admissionNo} request cancelled`)}
      />

      <ConfirmDialog
        open={dialog?.kind === "orderDischarge" || dialog?.kind === "discharge"}
        busy={busy}
        title={dialog?.kind === "orderDischarge" ? "Order discharge?" : "Complete discharge?"}
        message={
          dialog?.kind === "orderDischarge"
            ? `${personName(dialog?.row?.patient)} (${dialog?.row?.admissionNo}) may go home. The ward or front desk completes the discharge.`
            : `${personName(dialog?.row?.patient)} leaves ${dialog?.row?.currentWard?.name || ""} ${dialog?.row?.currentBed?.label || ""}. The bed is freed and the visit can then be billed, bed nights included.`
        }
        confirmLabel={dialog?.kind === "orderDischarge" ? "Order discharge" : "Discharge"}
        onConfirm={confirmStep}
        onClose={() => setDialog(null)}
      />

      <Snackbar open={Boolean(toast)} autoHideDuration={3500} onClose={() => setToast("")} message={toast} />
    </>
  );
}
