import { useState } from "react";
import { Button, Chip, IconButton, InputAdornment, Stack, TextField, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import SearchIcon from "@mui/icons-material/Search";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ConfirmDialog from "../../components/ConfirmDialog";
import ErrorState from "../../components/ErrorState";
import useResourceList from "../../hooks/useResourceList";
import useDebounce from "../../hooks/useDebounce";
import { employeesApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { canWrite } from "../../config/permissions";
import { ROLE_LABELS } from "../../config/navByRole";
import { formatDate } from "../../utils/dates";
import EmployeeDialog from "./EmployeeDialog";

export default function StaffPage() {
  const { user } = useAuth();
  const mayWrite = canWrite(user.role, "employees");

  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 300);
  const list = useResourceList(employeesApi, { search: debounced });

  const [dialog, setDialog] = useState({ open: false, employee: null });
  const [confirm, setConfirm] = useState({ open: false, row: null, busy: false });
  const [actionError, setActionError] = useState("");

  const handleDeactivate = async () => {
    setConfirm((c) => ({ ...c, busy: true }));
    setActionError("");
    try {
      await employeesApi.deactivate(confirm.row._id);
      setConfirm({ open: false, row: null, busy: false });
      list.reload();
    } catch (err) {
      setActionError(apiMessage(err, "Could not deactivate the employee"));
      setConfirm((c) => ({ ...c, busy: false }));
    }
  };

  const columns = [
    { field: "employeeId", headerName: "ID", width: 110 },
    {
      field: "name",
      headerName: "Name",
      flex: 1,
      minWidth: 170,
      valueGetter: (_v, row) => `${row.firstName} ${row.lastName}`,
    },
    { field: "jobTitle", headerName: "Job title", flex: 1, minWidth: 180 },
    {
      field: "department",
      headerName: "Department",
      width: 160,
      valueGetter: (_v, row) => row.department?.name || "—",
    },
    { field: "phone", headerName: "Phone", width: 130, valueFormatter: (v) => v || "—" },
    { field: "joinDate", headerName: "Joined", width: 140, valueFormatter: (v) => formatDate(v) },
    {
      field: "user",
      headerName: "Login",
      width: 150,
      sortable: false,
      renderCell: ({ row }) =>
        row.user ? (
          <Chip size="small" label={ROLE_LABELS[row.user.role] || row.user.role} variant="outlined" />
        ) : (
          "—"
        ),
    },
    ...(mayWrite
      ? [
          {
            field: "actions",
            headerName: "Actions",
            width: 110,
            sortable: false,
            renderCell: ({ row }) => (
              <>
                <Tooltip title="Edit">
                  <IconButton size="small" onClick={() => setDialog({ open: true, employee: row })}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Deactivate">
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => setConfirm({ open: true, row, busy: false })}
                  >
                    <PersonOffIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Staff"
        subtitle="Employees on the hospital payroll"
        action={
          mayWrite && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setDialog({ open: true, employee: null })}
            >
              Add employee
            </Button>
          )
        }
      />

      <Stack spacing={2}>
        <TextField
          placeholder="Search by name, ID, job title or email"
          size="small"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ maxWidth: 420 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />

        <ErrorState message={list.error || actionError} onRetry={list.error ? list.reload : undefined} sx={{ mb: 0 }} />

        <DataTable
        mobileTitle="name"
          rows={list.rows}
          error={list.error}
          columns={columns}
          loading={list.loading}
          rowCount={list.rowCount}
          paginationModel={list.paginationModel}
          onPaginationModelChange={list.setPaginationModel}
          emptyTitle={debounced ? "No matching employees" : "No employees yet"}
          emptyMessage={debounced ? "Try a different search." : mayWrite ? "Add the first one with Add employee." : undefined}
        />
      </Stack>

      <EmployeeDialog
        open={dialog.open}
        employee={dialog.employee}
        onClose={() => setDialog({ open: false, employee: null })}
        onSaved={() => {
          setDialog({ open: false, employee: null });
          list.reload();
        }}
      />

      <ConfirmDialog
        open={confirm.open}
        busy={confirm.busy}
        title="Deactivate employee?"
        message={`${confirm.row?.firstName || ""} ${confirm.row?.lastName || ""} (${confirm.row?.employeeId || ""}) will be removed from the active staff list. The record is kept, and a linked login is not affected.`}
        confirmLabel="Deactivate"
        onConfirm={handleDeactivate}
        onClose={() => setConfirm({ open: false, row: null, busy: false })}
      />
    </>
  );
}
