import { useMemo } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import useResourceList from "../../hooks/useResourceList";
import { reportsApi } from "../../api/resources";
import { formatCents } from "../../utils/money";
import { formatDate } from "../../utils/dates";

const label = (value) => String(value || "").replace(/_/g, " ");

// Per report: the table columns, the headline number, and the breakdowns.
// Everything a report shows comes from its own response; nothing is computed
// here except formatting.
const CONFIG = {
  patients: {
    empty: "No patients were registered in this period.",
    columns: [
      { field: "patientId", headerName: "Patient ID", width: 120 },
      { field: "name", headerName: "Name", flex: 1, minWidth: 180 },
      { field: "gender", headerName: "Gender", width: 110, valueFormatter: (v) => label(v) },
      { field: "age", headerName: "Age", width: 80, type: "number" },
      { field: "registered", headerName: "Registered", width: 140, valueFormatter: (v) => formatDate(v) },
    ],
    headline: (s) => [{ title: "Patients registered", value: s.total }],
    breakdowns: (s) => [
      { title: "By gender", items: s.byGender.map((g) => [label(g.gender), g.count]) },
      { title: "By age group", items: s.byAgeGroup.map((g) => [g.group, g.count]) },
      { title: "By day", items: s.byDay.map((d) => [formatDate(d.date), d.count]), scroll: true },
    ],
  },
  appointments: {
    empty: "No appointments fall in this period.",
    columns: [
      { field: "date", headerName: "Date", width: 140, valueFormatter: (v) => formatDate(v) },
      { field: "time", headerName: "Time", width: 120 },
      { field: "patientId", headerName: "Patient ID", width: 110 },
      { field: "patient", headerName: "Patient", flex: 1, minWidth: 160 },
      { field: "doctor", headerName: "Doctor", flex: 1, minWidth: 160 },
      {
        field: "status",
        headerName: "Status",
        width: 130,
        renderCell: ({ value }) => <Chip size="small" label={label(value)} variant="outlined" />,
      },
    ],
    headline: (s) => [{ title: "Appointments", value: s.total }],
    breakdowns: (s) => [
      { title: "By status", items: s.byStatus.map((x) => [label(x.status), x.count]) },
      { title: "By doctor", items: s.byDoctor.map((x) => [x.doctor, x.count]) },
    ],
  },
  revenue: {
    empty: "No payments were received in this period.",
    columns: [
      { field: "receiptNo", headerName: "Receipt", width: 110 },
      { field: "invoiceNo", headerName: "Invoice", width: 110 },
      { field: "patient", headerName: "Patient", flex: 1, minWidth: 160 },
      {
        field: "amount",
        headerName: "Amount",
        width: 140,
        align: "right",
        headerAlign: "right",
        // Integer cents from the API; rupees only here, for display.
        valueFormatter: (v) => formatCents(v),
      },
      { field: "method", headerName: "Method", width: 130, valueFormatter: (v) => label(v) },
      { field: "date", headerName: "Received", width: 160 },
    ],
    headline: (s) => [
      { title: "Collected", value: formatCents(s.total) },
      { title: "Payments", value: s.payments },
    ],
    breakdowns: (s) => [
      {
        title: "By method",
        items: s.byMethod.map((m) => [label(m.method), `${formatCents(m.amount)} (${m.count})`]),
      },
      {
        title: "By day",
        items: s.byDay.map((d) => [formatDate(d.date), formatCents(d.amount)]),
        scroll: true,
      },
    ],
  },
};

function Breakdown({ title, items, scroll }) {
  return (
    <Card variant="outlined" sx={{ height: "100%" }}>
      <CardContent>
        <Typography variant="subtitle2" gutterBottom>
          {title}
        </Typography>
        {items.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            None in this period.
          </Typography>
        ) : (
          <Box sx={scroll ? { maxHeight: 180, overflowY: "auto", pr: 1 } : undefined}>
            {items.map(([name, value]) => (
              <Stack key={name} direction="row" justifyContent="space-between" sx={{ py: 0.25 }}>
                <Typography variant="body2" sx={{ textTransform: "capitalize" }}>
                  {name}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, ml: 2 }}>
                  {value}
                </Typography>
              </Stack>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

export default function ReportPanel({ type, from, to }) {
  const config = CONFIG[type];
  const api = reportsApi[type];

  const extraParams = useMemo(() => ({ from, to }), [from, to]);
  const { rows, rowCount, meta, loading, error, paginationModel, setPaginationModel, reload } =
    useResourceList(api, { extraParams });

  // Report rows carry no single unique id (two cancelled appointments can
  // share a slot), so each gets a key from its position on the page.
  const keyed = useMemo(
    () => rows.map((row, i) => ({ ...row, __key: `${paginationModel.page}-${i}` })),
    [rows, paginationModel.page]
  );

  const summary = meta?.summary;

  return (
    <Stack spacing={2}>
      <ErrorState message={error} onRetry={reload} sx={{ mb: 0 }} />

      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "stretch" }}>
        {(summary ? config.headline(summary) : [{ title: "", value: "" }]).map((h, i) => (
          <Card key={h.title || i} variant="outlined" sx={{ minWidth: 180 }}>
            <CardContent>
              {loading || !summary ? (
                <>
                  <Skeleton width={110} />
                  <Skeleton width={80} height={40} />
                </>
              ) : (
                <>
                  <Typography variant="body2" color="text.secondary">
                    {h.title}
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 600 }}>
                    {h.value}
                  </Typography>
                </>
              )}
            </CardContent>
          </Card>
        ))}

        <Box sx={{ flex: 1 }} />

        <Stack justifyContent="center">
          <Tooltip title={rowCount === 0 ? "Nothing to export for this period" : ""}>
            {/* span: a disabled button does not fire the events a tooltip needs */}
            <span>
              <Button
                variant="contained"
                startIcon={<DownloadIcon />}
                href={api.csvUrl(from, to)}
                disabled={loading || rowCount === 0}
                download
              >
                Download CSV
              </Button>
            </span>
          </Tooltip>
        </Stack>
      </Stack>

      {summary && summary.total > 0 && (
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
          }}
        >
          {config.breakdowns(summary).map((b) => (
            <Breakdown key={b.title} {...b} />
          ))}
        </Box>
      )}

      <DataTable
        rows={keyed}
        error={error}
        columns={config.columns}
        loading={loading}
        rowCount={rowCount}
        paginationModel={paginationModel}
        onPaginationModelChange={setPaginationModel}
        getRowId={(row) => row.__key}
        emptyTitle="No data for this period"
        emptyMessage={config.empty}
      />
    </Stack>
  );
}
