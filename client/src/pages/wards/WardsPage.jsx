import { useEffect, useState } from "react";
import { Button, IconButton, Stack, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import BedIcon from "@mui/icons-material/SingleBed";
import BlockIcon from "@mui/icons-material/Block";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import ConfirmDialog from "../../components/ConfirmDialog";
import useResourceList from "../../hooks/useResourceList";
import { admissionsApi, wardsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { formatCents } from "../../utils/money";
import { WARD_TYPE_LABELS } from "../admissions/admissionMeta";
import WardDialog from "./WardDialog";
import BedsDialog from "./BedsDialog";

export default function WardsPage() {
  const list = useResourceList(wardsApi);
  const [occupancy, setOccupancy] = useState({});
  const [editing, setEditing] = useState({ open: false, ward: null });
  const [bedsFor, setBedsFor] = useState(null);
  const [confirm, setConfirm] = useState({ open: false, row: null, busy: false });
  const [actionError, setActionError] = useState("");

  // Bed counts per ward from the board, the single source of occupancy.
  const loadOccupancy = () =>
    admissionsApi
      .bedBoard()
      .then((board) => setOccupancy(Object.fromEntries(board.map((w) => [w._id, w.totals]))))
      .catch(() => setOccupancy({}));

  useEffect(() => {
    loadOccupancy();
  }, [list.rows]);

  const deactivate = async () => {
    setConfirm((c) => ({ ...c, busy: true }));
    setActionError("");
    try {
      await wardsApi.deactivate(confirm.row._id);
      setConfirm({ open: false, row: null, busy: false });
      list.reload();
    } catch (err) {
      setActionError(apiMessage(err, "Could not close the ward"));
      setConfirm((c) => ({ ...c, busy: false }));
    }
  };

  const columns = [
    { field: "name", headerName: "Ward", flex: 1, minWidth: 180 },
    { field: "type", headerName: "Type", width: 140, valueFormatter: (v) => WARD_TYPE_LABELS[v] || v },
    {
      field: "dailyRate",
      headerName: "Per night",
      width: 130,
      align: "right",
      headerAlign: "right",
      valueFormatter: (v) => formatCents(Math.round(Number(v) * 100)),
    },
    {
      field: "beds",
      headerName: "Beds",
      width: 200,
      sortable: false,
      valueGetter: (_v, row) => {
        const t = occupancy[row._id];
        return t ? `${t.beds} beds · ${t.occupied} occupied · ${t.free} free` : "—";
      },
    },
    {
      field: "actions",
      headerName: "Actions",
      width: 150,
      sortable: false,
      renderCell: ({ row }) => (
        <>
          <Tooltip title="Manage beds">
            <IconButton size="small" onClick={() => setBedsFor(row)}>
              <BedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit">
            <IconButton size="small" onClick={() => setEditing({ open: true, ward: row })}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Close ward">
            <IconButton size="small" color="error" onClick={() => setConfirm({ open: true, row, busy: false })}>
              <BlockIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Wards & Beds"
        subtitle="Wards, their nightly rates, and their beds"
        action={
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing({ open: true, ward: null })}>
            Add ward
          </Button>
        }
      />

      <Stack spacing={2}>
        <ErrorState message={list.error || actionError} onRetry={list.error ? list.reload : undefined} sx={{ mb: 0 }} />
        <DataTable
          rows={list.rows}
          error={list.error}
          columns={columns}
          loading={list.loading}
          rowCount={list.rowCount}
          paginationModel={list.paginationModel}
          onPaginationModelChange={list.setPaginationModel}
          emptyTitle="No wards yet"
          emptyMessage="Add a ward, then add its beds."
        />
      </Stack>

      <WardDialog
        open={editing.open}
        ward={editing.ward}
        onClose={() => setEditing({ open: false, ward: null })}
        onSaved={() => {
          setEditing({ open: false, ward: null });
          list.reload();
        }}
      />

      <BedsDialog
        open={Boolean(bedsFor)}
        ward={bedsFor}
        onClose={() => {
          setBedsFor(null);
          loadOccupancy();
        }}
      />

      <ConfirmDialog
        open={confirm.open}
        busy={confirm.busy}
        title="Close this ward?"
        message={`${confirm.row?.name} and its beds will no longer be offered for admissions. A ward with patients in it cannot be closed. Past stays keep their history.`}
        confirmLabel="Close ward"
        onConfirm={deactivate}
        onClose={() => setConfirm({ open: false, row: null, busy: false })}
      />
    </>
  );
}
