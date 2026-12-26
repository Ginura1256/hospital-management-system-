import { useState } from "react";
import { Button, Chip, InputAdornment, Stack, TextField } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import ConfirmDialog from "../../components/ConfirmDialog";
import useResourceList from "../../hooks/useResourceList";
import useDebounce from "../../hooks/useDebounce";
import { labTestsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { can } from "../../config/permissions";
import LabTestDialog from "./LabTestDialog";

export default function LabCataloguePage() {
  const { user } = useAuth();
  const mayWrite = can(user.role, "labTests", "write");

  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 400);
  const list = useResourceList(labTestsApi, { search: debounced });

  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const deactivate = async (row) => {
    setBusy(true);
    setError("");
    try {
      await labTestsApi.deactivate(row._id);
      list.reload();
    } catch (err) {
      setError(apiMessage(err, "Could not withdraw the test"));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const columns = [
    { field: "code", headerName: "Code", width: 110 },
    { field: "name", headerName: "Test", flex: 1, minWidth: 200 },
    {
      field: "sampleType",
      headerName: "Sample",
      width: 110,
      renderCell: (p) => <span style={{ textTransform: "capitalize" }}>{p.row.sampleType}</span>,
    },
    {
      field: "price",
      headerName: "Price",
      width: 110,
      valueGetter: (v) => `Rs. ${v}`,
    },
    { field: "referenceRange", headerName: "Reference range", flex: 1, minWidth: 180 },
    {
      field: "active",
      headerName: "Status",
      width: 110,
      renderCell: (p) => (
        <Chip
          size="small"
          label={p.row.active ? "Offered" : "Withdrawn"}
          color={p.row.active ? "success" : "default"}
        />
      ),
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
                <Button
                  size="small"
                  onClick={() => {
                    setEditing(p.row);
                    setOpen(true);
                  }}
                >
                  Edit
                </Button>
                {p.row.active && (
                  <Button
                    size="small"
                    color="error"
                    onClick={() =>
                      setConfirm({
                        title: "Withdraw this test?",
                        message: `${p.row.name} will no longer be orderable. Existing requests are unaffected.`,
                        confirmLabel: "Withdraw",
                        run: () => deactivate(p.row),
                      })
                    }
                  >
                    Withdraw
                  </Button>
                )}
              </Stack>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Lab Test Catalogue"
        subtitle="Tests the laboratory offers, with sample type and price"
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
              Add Test
            </Button>
          )
        }
      />

      <Stack spacing={2}>
        <TextField
          placeholder="Search by name or code"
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

        <ErrorState
          message={list.error || error}
          onRetry={list.error ? list.reload : undefined}
          sx={{ mb: 0 }}
        />

        <DataTable
        mobileTitle="name"
          emptyTitle="No lab tests"
          emptyMessage="The test catalogue is empty or nothing matches the search."
          rows={list.rows}
          error={list.error}
          columns={columns}
          loading={list.loading}
          rowCount={list.rowCount}
          paginationModel={list.paginationModel}
          onPaginationModelChange={list.setPaginationModel}
        />
      </Stack>

      <LabTestDialog
        open={open}
        test={editing}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          list.reload();
        }}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        busy={busy}
        onConfirm={() => confirm?.run()}
        onClose={() => setConfirm(null)}
      />
    </>
  );
}
