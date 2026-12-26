import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Button, Snackbar, Stack } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import PageHeader from "../../components/PageHeader";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import StatusChip from "../../components/StatusChip";
import ConfirmDialog from "../../components/ConfirmDialog";
import useResourceList from "../../hooks/useResourceList";
import { appointmentsApi, doctorsApi } from "../../api/resources";
import { apiMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { canEditVitals, canWrite, isSelfScoped } from "../../config/permissions";
import { formatDate, today } from "../../utils/dates";
import AppointmentFilters from "./AppointmentFilters";
import AppointmentRowActions from "./AppointmentRowActions";
import BookAppointmentDialog from "./BookAppointmentDialog";
import RescheduleDialog from "./RescheduleDialog";
import CancelDialog from "./CancelDialog";

const LINKABLE_STATUSES = ["scheduled", "checked_in", "completed", "cancelled", "no_show"];

export default function AppointmentsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const mayBook = canWrite(user.role, "appointments");
  const ownOnly = isSelfScoped(user.role);
  const mayConsult = canWrite(user.role, "medicalRecords");
  // A nurse cannot open a consultation, but may record vitals on one. Without
  // this the server capability would exist with nothing in the UI linking to it.
  const mayRecordVitals = !mayConsult && canEditVitals(user.role);

  // A dashboard card or quick action can open this page pre-filtered
  // (?date=, ?status=) or with the booking dialog open (?action=book). Every
  // value is checked; anything unexpected falls back to the normal default.
  const [params, setParams] = useSearchParams();
  const linkDate = params.get("date");
  const linkStatus = params.get("status");

  const [date, setDate] = useState(
    linkDate && /^\d{4}-\d{2}-\d{2}$/.test(linkDate) ? linkDate : today()
  );
  const [doctorId, setDoctorId] = useState("");
  const [status, setStatus] = useState(LINKABLE_STATUSES.includes(linkStatus) ? linkStatus : "");
  const [doctors, setDoctors] = useState([]);

  const [booking, setBooking] = useState(mayBook && params.get("action") === "book");

  // The action is a one-off: drop it from the address so a refresh or the
  // back button does not reopen the dialog. Filters stay; they describe the view.
  useEffect(() => {
    if (params.has("action")) {
      const next = new URLSearchParams(params);
      next.delete("action");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);
  const [rescheduling, setRescheduling] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [actionError, setActionError] = useState("");

  const extraParams = useMemo(
    () => ({
      ...(date && { date }),
      // The server ignores this for a doctor and substitutes their own id, but
      // sending it would be noise.
      ...(!ownOnly && doctorId && { doctor: doctorId }),
      ...(status && { status }),
    }),
    [date, doctorId, status, ownOnly]
  );

  const list = useResourceList(appointmentsApi, { extraParams });

  useEffect(() => {
    if (ownOnly) return;
    doctorsApi
      .list({ limit: 100 })
      .then((res) => setDoctors(res.items))
      .catch(() => setDoctors([]));
  }, [ownOnly]);

  const runAction = async (fn, message) => {
    setBusy(true);
    setActionError("");
    try {
      await fn();
      setToast(message);
      list.reload();
    } catch (err) {
      setActionError(apiMessage(err, "Action failed"));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const columns = [
    {
      field: "startTime",
      headerName: "Time",
      width: 130,
      sortable: false,
      valueGetter: (_v, row) => `${row.startTime} - ${row.endTime}`,
    },
    {
      field: "patient",
      headerName: "Patient",
      flex: 1,
      minWidth: 200,
      sortable: false,
      valueGetter: (_v, row) =>
        row.patient ? `${row.patient.patientId} - ${row.patient.firstName} ${row.patient.lastName}` : "-",
    },
    ...(ownOnly
      ? []
      : [
          {
            field: "doctor",
            headerName: "Doctor",
            flex: 1,
            minWidth: 170,
            sortable: false,
            valueGetter: (_v, row) => row.doctor?.user?.name || "-",
          },
        ]),
    {
      field: "reason",
      headerName: "Reason",
      flex: 1,
      minWidth: 150,
      sortable: false,
      valueGetter: (_v, row) => row.reason || "-",
    },
    {
      field: "status",
      headerName: "Status",
      width: 130,
      sortable: false,
      renderCell: (params) => <StatusChip status={params.row.status} />,
    },
    {
      field: "actions",
      headerName: "Actions",
      width: 150,
      sortable: false,
      align: "right",
      headerAlign: "right",
      renderCell: (params) => (
        <AppointmentRowActions
          row={params.row}
          mayWrite={mayBook}
          // Admin and receptionist can close a visit nobody documented. A
          // doctor completes it by finalising the consultation instead.
          mayComplete={mayBook}
          mayConsult={mayConsult}
          mayRecordVitals={mayRecordVitals}
          onStartConsultation={() => navigate(`/consultations/${params.row._id}`)}
          onCheckIn={() =>
            runAction(
              () => appointmentsApi.setStatus(params.row._id, "checked_in"),
              "Patient checked in"
            )
          }
          onComplete={() =>
            setConfirm({
              title: "Mark completed?",
              message: "This closes the appointment and cannot be undone.",
              confirmLabel: "Mark completed",
              run: () =>
                runAction(
                  () => appointmentsApi.setStatus(params.row._id, "completed"),
                  "Appointment completed"
                ),
            })
          }
          onNoShow={() =>
            setConfirm({
              title: "Mark as no show?",
              message: "The slot becomes available for booking again.",
              confirmLabel: "Mark no show",
              run: () =>
                runAction(
                  () => appointmentsApi.setStatus(params.row._id, "no_show"),
                  "Marked as no show"
                ),
            })
          }
          onReschedule={() => setRescheduling(params.row)}
          onCancel={() => setCancelling(params.row)}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={ownOnly ? "My Appointments" : "Appointments"}
        subtitle={formatDate(date)}
        action={
          mayBook && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setBooking(true)}>
              Book Appointment
            </Button>
          )
        }
      />

      <Stack spacing={2}>
        <AppointmentFilters
          date={date}
          onDateChange={setDate}
          doctorId={doctorId}
          onDoctorChange={setDoctorId}
          status={status}
          onStatusChange={setStatus}
          doctors={doctors}
          showDoctor={!ownOnly}
        />

        <ErrorState message={list.error} onRetry={list.reload} sx={{ mb: 0 }} />
        {actionError && (
          <Alert severity="error" onClose={() => setActionError("")}>
            {actionError}
          </Alert>
        )}

        <DataTable
        mobileTitle="patient"
          emptyTitle="No appointments"
          emptyMessage="Nothing is booked for this date and filter."
          rows={list.rows}
          error={list.error}
          columns={columns}
          loading={list.loading}
          rowCount={list.rowCount}
          paginationModel={list.paginationModel}
          onPaginationModelChange={list.setPaginationModel}
        />
      </Stack>

      <BookAppointmentDialog
        open={booking}
        onClose={() => setBooking(false)}
        onSaved={() => {
          setBooking(false);
          setToast("Appointment booked");
          list.reload();
        }}
      />

      <RescheduleDialog
        open={Boolean(rescheduling)}
        appointment={rescheduling}
        onClose={() => setRescheduling(null)}
        onSaved={() => {
          setRescheduling(null);
          setToast("Appointment rescheduled");
          list.reload();
        }}
      />

      <CancelDialog
        open={Boolean(cancelling)}
        appointment={cancelling}
        onClose={() => setCancelling(null)}
        onSaved={() => {
          setCancelling(null);
          setToast("Appointment cancelled");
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

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast("")}
        message={toast}
      />
    </>
  );
}
