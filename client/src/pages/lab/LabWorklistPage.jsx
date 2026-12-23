import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Chip, Divider, Snackbar, Stack, Tab, Tabs } from "@mui/material";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import LabStatusChip, { FlagChip } from "../../components/LabStatusChip";
import useResourceList from "../../hooks/useResourceList";
import { labRequestsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { can } from "../../config/permissions";
import ResultDialog from "./ResultDialog";

const TABS = [
  { label: "Requested", status: "requested" },
  { label: "Sample collected", status: "sample_collected" },
  { label: "Resulted", status: "resulted" },
  { label: "Cancelled", status: "cancelled" },
];

export default function LabWorklistPage() {
  const { user } = useAuth();
  const mayProcess = can(user.role, "labRequests", "process");

  // ?status=sample_collected (from the dashboard) opens on that tab; an
  // unknown value falls back to the first.
  const [params] = useSearchParams();
  const linkedTab = TABS.findIndex((t) => t.status === params.get("status"));

  const [tab, setTab] = useState(linkedTab >= 0 ? linkedTab : 0);
  const [resulting, setResulting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const extraParams = useMemo(() => ({ status: TABS[tab].status }), [tab]);
  const list = useResourceList(labRequestsApi, { extraParams });

  const collect = async (row) => {
    setBusy(true);
    setError("");
    try {
      await labRequestsApi.collect(row._id);
      setToast("Sample marked as collected");
      list.reload();
    } catch (err) {
      setError(apiMessage(err, "Could not mark the sample collected"));
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      field: "patient",
      headerName: "Patient",
      flex: 1,
      minWidth: 200,
      sortable: false,
      valueGetter: (_v, row) =>
        row.patient
          ? `${row.patient.patientId} - ${row.patient.firstName} ${row.patient.lastName}`
          : "-",
    },
    {
      field: "age",
      headerName: "Age / Sex",
      width: 110,
      sortable: false,
      valueGetter: (_v, row) =>
        row.patient ? `${row.patient.age ?? "-"} / ${row.patient.gender ?? "-"}` : "-",
    },
    {
      field: "test",
      headerName: "Test",
      flex: 1,
      minWidth: 180,
      sortable: false,
      valueGetter: (_v, row) => (row.test ? `${row.test.name} (${row.test.code})` : "-"),
    },
    {
      field: "priority",
      headerName: "Priority",
      width: 110,
      renderCell: (p) => (
        <Chip
          size="small"
          label={p.row.priority}
          color={p.row.priority === "urgent" ? "error" : "default"}
          variant={p.row.priority === "urgent" ? "filled" : "outlined"}
          sx={{ textTransform: "capitalize" }}
        />
      ),
    },
    { field: "clinicalNote", headerName: "Note", flex: 1, minWidth: 160, sortable: false },
    ...(TABS[tab].status === "resulted"
      ? [
          {
            field: "resultValue",
            headerName: "Result",
            width: 150,
            sortable: false,
            valueGetter: (_v, row) => `${row.resultValue ?? "-"} ${row.resultUnit ?? ""}`.trim(),
          },
          {
            field: "flag",
            headerName: "Flag",
            width: 110,
            sortable: false,
            renderCell: (p) => <FlagChip flag={p.row.flag} />,
          },
        ]
      : [
          {
            field: "status",
            headerName: "Status",
            width: 160,
            sortable: false,
            renderCell: (p) => <LabStatusChip status={p.row.status} />,
          },
        ]),
    ...(mayProcess
      ? [
          {
            field: "actions",
            headerName: "",
            width: 150,
            sortable: false,
            align: "right",
            headerAlign: "right",
            renderCell: (p) => {
              if (p.row.status === "requested") {
                return (
                  <Button size="small" variant="outlined" disabled={busy} onClick={() => collect(p.row)}>
                    Collect sample
                  </Button>
                );
              }
              if (p.row.status === "sample_collected") {
                return (
                  <Button size="small" variant="contained" onClick={() => setResulting(p.row)}>
                    Enter result
                  </Button>
                );
              }
              return null;
            },
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Lab Worklist"
        subtitle="Urgent requests first, then oldest. Patient identity and the ordering note only."
      />

      <Stack spacing={2}>
        <Tabs value={tab} onChange={(_e, v) => setTab(v)} variant="scrollable" allowScrollButtonsMobile>
          {TABS.map((t) => (
            <Tab key={t.status} label={t.label} />
          ))}
        </Tabs>
        <Divider />

        <ErrorState
          message={list.error || error}
          onRetry={list.error ? list.reload : undefined}
          sx={{ mb: 0 }}
        />

        <DataTable
          emptyTitle="Nothing on this list"
          emptyMessage="No lab requests are in this state right now."
          rows={list.rows}
          error={list.error}
          columns={columns}
          loading={list.loading}
          rowCount={list.rowCount}
          paginationModel={list.paginationModel}
          onPaginationModelChange={list.setPaginationModel}
        />
      </Stack>

      <ResultDialog
        open={Boolean(resulting)}
        request={resulting}
        onClose={() => setResulting(null)}
        onSaved={() => {
          setResulting(null);
          setToast("Result saved");
          list.reload();
        }}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast("")}
        message={toast}
      />
    </>
  );
}
