import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button, MenuItem, Paper, Stack, TextField } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import useResourceList from "../../hooks/useResourceList";
import { useAuth } from "../../auth/AuthContext";
import { can } from "../../config/permissions";
import { invoicesApi } from "../../api/resources";
import { formatCents } from "../../utils/money";
import InvoiceStatusChip, { INVOICE_STATUS_OPTIONS } from "./InvoiceStatusChip";
import CreateInvoiceDialog from "./CreateInvoiceDialog";

const STATUS_FILTERS = ["open", ...INVOICE_STATUS_OPTIONS.map((o) => o.value)];

export default function BillingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const canCreate = can(user?.role, "invoices", "create");

  // A dashboard card can open this page filtered (?status=open) and a quick
  // action can open it with the create dialog showing (?action=create).
  const [params, setParams] = useSearchParams();
  const linkStatus = params.get("status");

  const [status, setStatus] = useState(STATUS_FILTERS.includes(linkStatus) ? linkStatus : "");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [creating, setCreating] = useState(canCreate && params.get("action") === "create");

  // One-off: remove the action so a refresh does not reopen the dialog.
  useEffect(() => {
    if (params.has("action")) {
      const next = new URLSearchParams(params);
      next.delete("action");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const extraParams = useMemo(
    () => ({
      ...(status && { status }),
      ...(invoiceNo.trim() && { invoiceNo: invoiceNo.trim() }),
      ...(from && { from }),
      ...(to && { to }),
    }),
    [status, invoiceNo, from, to]
  );

  const { rows, rowCount, loading, error, paginationModel, setPaginationModel, reload } =
    useResourceList(invoicesApi, { extraParams });

  const columns = [
    { field: "invoiceNo", headerName: "Invoice", width: 120 },
    {
      field: "patient",
      headerName: "Patient",
      flex: 1,
      minWidth: 200,
      sortable: false,
      valueGetter: (_v, row) =>
        `${row.patient?.firstName || ""} ${row.patient?.lastName || ""} (${
          row.patient?.patientId || "-"
        })`,
    },
    {
      field: "createdAt",
      headerName: "Date",
      width: 120,
      valueGetter: (value) => (value ? String(value).slice(0, 10) : ""),
    },
    {
      field: "total",
      headerName: "Total",
      width: 130,
      align: "right",
      headerAlign: "right",
      renderCell: ({ value }) => formatCents(value),
    },
    {
      field: "amountPaid",
      headerName: "Paid",
      width: 130,
      align: "right",
      headerAlign: "right",
      renderCell: ({ value }) => formatCents(value),
    },
    {
      field: "balance",
      headerName: "Balance",
      width: 130,
      align: "right",
      headerAlign: "right",
      renderCell: ({ value }) => formatCents(value),
    },
    {
      field: "status",
      headerName: "Status",
      width: 120,
      renderCell: ({ value }) => <InvoiceStatusChip status={value} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="Billing"
        subtitle="Invoices raised from finished visits"
        action={
          canCreate && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreating(true)}>
              Create invoice
            </Button>
          )
        }
      />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
          <TextField
            select
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            sx={{ minWidth: 160 }}
            size="small"
          >
            <MenuItem value="">All</MenuItem>
            {/* Not a status an invoice can have: the bills still owed money,
                the same set the dashboard's cards count. */}
            <MenuItem value="open">Open (unpaid or part paid)</MenuItem>
            {INVOICE_STATUS_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="Invoice no"
            placeholder="INV-0001"
            value={invoiceNo}
            onChange={(e) => setInvoiceNo(e.target.value)}
            size="small"
          />

          <TextField
            label="From"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            InputLabelProps={{ shrink: true }}
            size="small"
          />

          <TextField
            label="To"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            InputLabelProps={{ shrink: true }}
            size="small"
          />

          <Button
            onClick={() => {
              setStatus("");
              setInvoiceNo("");
              setFrom("");
              setTo("");
            }}
          >
            Clear
          </Button>
        </Stack>
      </Paper>

      <ErrorState message={error} onRetry={reload} />

      <DataTable
        emptyTitle="No invoices"
        emptyMessage={
          Object.keys(extraParams).length
            ? "No invoice matches these filters."
            : "Invoices appear here once a finished visit is billed."
        }
        rows={rows}
        error={error}
        columns={columns}
        loading={loading}
        rowCount={rowCount}
        paginationModel={paginationModel}
        onPaginationModelChange={setPaginationModel}
        onRowClick={(params) => navigate(`/billing/${params.id}`)}
      />

      <CreateInvoiceDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(invoice) => {
          setCreating(false);
          reload();
          navigate(`/billing/${invoice._id}`);
        }}
      />
    </>
  );
}
