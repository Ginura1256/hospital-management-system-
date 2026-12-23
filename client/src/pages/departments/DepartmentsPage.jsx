import { useState } from "react";
import { Button, IconButton, Stack, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import ConfirmDialog from "../../components/ConfirmDialog";
import DepartmentDialog from "./DepartmentDialog";
import useResourceList from "../../hooks/useResourceList";
import { departmentsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { canWrite } from "../../config/permissions";

export default function DepartmentsPage() {
  const { user } = useAuth();
  const mayWrite = canWrite(user.role, "departments");

  const list = useResourceList(departmentsApi);
  const [dialog, setDialog] = useState({ open: false, department: null });
  const [confirm, setConfirm] = useState({ open: false, row: null, busy: false });
  const [actionError, setActionError] = useState("");

  const handleDeactivate = async () => {
    setConfirm((c) => ({ ...c, busy: true }));
    setActionError("");
    try {
      await departmentsApi.deactivate(confirm.row._id);
      setConfirm({ open: false, row: null, busy: false });
      list.reload();
    } catch (err) {
      setActionError(apiMessage(err, "Could not deactivate department"));
      setConfirm((c) => ({ ...c, busy: false }));
    }
  };

  const columns = [
    { field: "name", headerName: "Name", flex: 1, minWidth: 180 },
    { field: "description", headerName: "Description", flex: 2, minWidth: 240 },
    ...(mayWrite
      ? [
          {
            field: "actions",
            headerName: "Actions",
            width: 120,
            sortable: false,
            renderCell: (params) => (
              <>
                <Tooltip title="Edit">
                  <IconButton
                    size="small"
                    onClick={() => setDialog({ open: true, department: params.row })}
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Deactivate">
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => setConfirm({ open: true, row: params.row, busy: false })}
                  >
                    <DeleteIcon fontSize="small" />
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
        title="Departments"
        subtitle="Clinical departments across the hospital"
        action={
          mayWrite && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setDialog({ open: true, department: null })}
            >
              Add Department
            </Button>
          )
        }
      />

      <Stack spacing={2}>
        <ErrorState
          message={list.error || actionError}
          onRetry={list.error ? list.reload : undefined}
          sx={{ mb: 0 }}
        />

        <DataTable
          emptyTitle="No departments"
          emptyMessage={mayWrite ? "Add the first one with Add Department." : undefined}
          rows={list.rows}
          error={list.error}
          columns={columns}
          loading={list.loading}
          rowCount={list.rowCount}
          paginationModel={list.paginationModel}
          onPaginationModelChange={list.setPaginationModel}
        />
      </Stack>

      <DepartmentDialog
        open={dialog.open}
        department={dialog.department}
        onClose={() => setDialog({ open: false, department: null })}
        onSaved={() => {
          setDialog({ open: false, department: null });
          list.reload();
        }}
      />

      <ConfirmDialog
        open={confirm.open}
        busy={confirm.busy}
        title="Deactivate department?"
        message={`"${confirm.row?.name}" will be hidden from active lists. This does not delete it.`}
        confirmLabel="Deactivate"
        onConfirm={handleDeactivate}
        onClose={() => setConfirm({ open: false, row: null, busy: false })}
      />
    </>
  );
}
