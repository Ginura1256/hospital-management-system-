import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, InputAdornment, Stack, TextField } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import useResourceList from "../../hooks/useResourceList";
import useDebounce from "../../hooks/useDebounce";
import { patientsApi } from "../../api/resources";
import { useAuth } from "../../auth/AuthContext";
import { canWrite } from "../../config/permissions";

function age(dob) {
  if (!dob) return "-";
  const diff = Date.now() - new Date(dob).getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

export default function PatientsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const mayWrite = canWrite(user.role, "patients");

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 400);
  const list = useResourceList(patientsApi, { search: debouncedSearch });

  const columns = [
    { field: "patientId", headerName: "Patient ID", width: 120 },
    {
      field: "name",
      headerName: "Name",
      flex: 1,
      minWidth: 180,
      sortable: false,
      valueGetter: (_value, row) => `${row.firstName} ${row.lastName}`,
    },
    {
      field: "dob",
      headerName: "Age",
      width: 80,
      valueGetter: (value) => age(value),
    },
    { field: "gender", headerName: "Gender", width: 100 },
    { field: "phone", headerName: "Phone", width: 140 },
    { field: "bloodGroup", headerName: "Blood", width: 90 },
  ];

  return (
    <>
      <PageHeader
        title="Patients"
        subtitle="Register, search and manage patient records"
        action={
          mayWrite && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => navigate("/patients/new")}
            >
              Register Patient
            </Button>
          )
        }
      />

      <Stack spacing={2}>
        <TextField
          placeholder="Search by name, patient ID or phone"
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
        mobileTitle="name"
          emptyTitle={debouncedSearch ? "No matching patients" : "No patients yet"}
          emptyMessage={debouncedSearch ? "Try a name, patient ID or phone number." : undefined}
          rows={list.rows}
          error={list.error}
          columns={columns}
          loading={list.loading}
          rowCount={list.rowCount}
          paginationModel={list.paginationModel}
          onPaginationModelChange={list.setPaginationModel}
          onRowClick={(params) => navigate(`/patients/${params.row._id}`)}
        />
      </Stack>
    </>
  );
}
