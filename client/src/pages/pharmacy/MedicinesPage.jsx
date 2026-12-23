import { useEffect, useState } from "react";
import { Alert, Button, Chip, InputAdornment, Stack, TextField } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import useResourceList from "../../hooks/useResourceList";
import useDebounce from "../../hooks/useDebounce";
import { medicinesApi, pharmacyApi } from "../../api/resources";
import { useAuth } from "../../auth/AuthContext";
import { can } from "../../config/permissions";
import MedicineDialog from "./MedicineDialog";
import RestockDialog from "./RestockDialog";

function StockChips({ row }) {
  return (
    <Stack direction="row" spacing={0.5}>
      {row.expired && <Chip size="small" color="error" label="Expired" />}
      {!row.expired && row.expiringSoon && <Chip size="small" color="warning" label="Expiring" />}
      {row.lowStock && <Chip size="small" color="warning" variant="outlined" label="Low stock" />}
    </Stack>
  );
}

export default function MedicinesPage() {
  const { user } = useAuth();
  const mayWrite = can(user.role, "medicines", "write");
  const maySeeAlerts = can(user.role, "pharmacy", "read");

  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 400);
  const list = useResourceList(medicinesApi, { search: debounced });

  const [counts, setCounts] = useState(null);
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [restocking, setRestocking] = useState(null);

  const loadAlerts = () => {
    if (!maySeeAlerts) return;
    pharmacyApi
      .alerts()
      .then((data) => setCounts(data.counts))
      .catch(() => setCounts(null));
  };

  useEffect(loadAlerts, [maySeeAlerts]);

  const columns = [
    { field: "name", headerName: "Medicine", flex: 1, minWidth: 170 },
    {
      field: "strength",
      headerName: "Form",
      width: 150,
      sortable: false,
      valueGetter: (_v, row) => [row.form, row.strength].filter(Boolean).join(" "),
    },
    { field: "unitPrice", headerName: "Price", width: 100, valueGetter: (v) => `Rs. ${v}` },
    { field: "quantity", headerName: "Stock", width: 90 },
    { field: "reorderLevel", headerName: "Reorder at", width: 110 },
    { field: "expiryDate", headerName: "Expires", width: 120 },
    { field: "batchNo", headerName: "Batch", width: 120 },
    {
      field: "flags",
      headerName: "Alerts",
      width: 210,
      sortable: false,
      renderCell: (p) => <StockChips row={p.row} />,
    },
    ...(mayWrite
      ? [
          {
            field: "actions",
            headerName: "",
            width: 160,
            sortable: false,
            align: "right",
            headerAlign: "right",
            renderCell: (p) => (
              <Stack direction="row" spacing={1}>
                <Button size="small" onClick={() => setRestocking(p.row)}>
                  Restock
                </Button>
                <Button
                  size="small"
                  onClick={() => {
                    setEditing(p.row);
                    setOpen(true);
                  }}
                >
                  Edit
                </Button>
              </Stack>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Medicines"
        subtitle="Stock, prices and expiry"
        action={
          mayWrite && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              Add Medicine
            </Button>
          )
        }
      />

      <Stack spacing={2}>
        {counts && (counts.expired > 0 || counts.lowStock > 0 || counts.expiringSoon > 0) && (
          <Alert severity={counts.expired > 0 ? "error" : "warning"}>
            {counts.expired > 0 && `${counts.expired} expired. `}
            {counts.expiringSoon > 0 && `${counts.expiringSoon} expiring within 30 days. `}
            {counts.lowStock > 0 && `${counts.lowStock} at or below reorder level.`}
          </Alert>
        )}

        <TextField
          placeholder="Search by name, generic name or batch"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          fullWidth
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />

        <ErrorState message={list.error} onRetry={list.reload} sx={{ mb: 0 }} />

        <DataTable
          emptyTitle="No medicines"
          emptyMessage="Nothing in stock matches this search."
          rows={list.rows}
          error={list.error}
          columns={columns}
          loading={list.loading}
          rowCount={list.rowCount}
          paginationModel={list.paginationModel}
          onPaginationModelChange={list.setPaginationModel}
        />
      </Stack>

      <MedicineDialog
        open={open}
        medicine={editing}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          list.reload();
          loadAlerts();
        }}
      />

      <RestockDialog
        open={Boolean(restocking)}
        medicine={restocking}
        onClose={() => setRestocking(null)}
        onSaved={() => {
          setRestocking(null);
          list.reload();
          loadAlerts();
        }}
      />
    </>
  );
}
