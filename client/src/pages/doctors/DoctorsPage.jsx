import { useEffect, useState } from "react";
import { Button, Chip, IconButton, Stack, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import DoctorDialog from "./DoctorDialog";
import useResourceList from "../../hooks/useResourceList";
import { departmentsApi, doctorsApi } from "../../api/resources";
import { useAuth } from "../../auth/AuthContext";
import { canWrite } from "../../config/permissions";

export default function DoctorsPage() {
  const { user } = useAuth();
  const mayWrite = canWrite(user.role, "doctors");

  const list = useResourceList(doctorsApi);
  const [departments, setDepartments] = useState([]);
  const [dialog, setDialog] = useState({ open: false, doctor: null });

  useEffect(() => {
    departmentsApi
      .list({ limit: 100 })
      .then((res) => setDepartments(res.items))
      .catch(() => setDepartments([]));
  }, []);

  const columns = [
    {
      field: "user",
      headerName: "Doctor",
      flex: 1,
      minWidth: 180,
      valueGetter: (value) => value?.name || "-",
    },
    {
      field: "department",
      headerName: "Department",
      flex: 1,
      minWidth: 150,
      valueGetter: (value) => value?.name || "-",
    },
    { field: "specialization", headerName: "Specialization", flex: 1, minWidth: 170 },
    {
      field: "consultationFee",
      headerName: "Fee",
      width: 110,
      valueFormatter: (value) => `Rs. ${Number(value).toLocaleString()}`,
    },
    {
      field: "availability",
      headerName: "Availability",
      width: 130,
      sortable: false,
      renderCell: (params) => (
        <Chip size="small" label={`${params.value?.length || 0} slots`} variant="outlined" />
      ),
    },
    ...(mayWrite
      ? [
          {
            field: "actions",
            headerName: "Actions",
            width: 90,
            sortable: false,
            renderCell: (params) => (
              <Tooltip title="Edit">
                <IconButton
                  size="small"
                  onClick={() => setDialog({ open: true, doctor: params.row })}
                >
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Doctors"
        subtitle="Doctor profiles, departments and consultation fees"
        action={
          mayWrite && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setDialog({ open: true, doctor: null })}
            >
              Add Doctor
            </Button>
          )
        }
      />

      <Stack spacing={2}>
        <ErrorState message={list.error} onRetry={list.reload} sx={{ mb: 0 }} />

        <DataTable
          emptyTitle="No doctors found"
          emptyMessage="Try a different search or department."
          rows={list.rows}
          error={list.error}
          columns={columns}
          loading={list.loading}
          rowCount={list.rowCount}
          paginationModel={list.paginationModel}
          onPaginationModelChange={list.setPaginationModel}
        />
      </Stack>

      <DoctorDialog
        open={dialog.open}
        doctor={dialog.doctor}
        departments={departments}
        onClose={() => setDialog({ open: false, doctor: null })}
        onSaved={() => {
          setDialog({ open: false, doctor: null });
          list.reload();
        }}
      />
    </>
  );
}
