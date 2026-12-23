import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import ProtectedRoute from "./auth/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";
import Login from "./pages/Login";
import DashboardPage from "./pages/dashboard/DashboardPage";
import NotFound from "./pages/NotFound";
import DepartmentsPage from "./pages/departments/DepartmentsPage";
import DoctorsPage from "./pages/doctors/DoctorsPage";
import PatientsPage from "./pages/patients/PatientsPage";
import PatientFormPage from "./pages/patients/PatientFormPage";
import PatientDetailPage from "./pages/patients/PatientDetailPage";
import AppointmentsPage from "./pages/appointments/AppointmentsPage";
import ConsultationPage from "./pages/consultation/ConsultationPage";
import RecordView from "./pages/records/RecordView";
import LabCataloguePage from "./pages/lab/LabCataloguePage";
import LabWorklistPage from "./pages/lab/LabWorklistPage";
import MedicinesPage from "./pages/pharmacy/MedicinesPage";
import PrescriptionQueuePage from "./pages/pharmacy/PrescriptionQueuePage";
import BillingPage from "./pages/billing/BillingPage";
import InvoiceDetailPage from "./pages/billing/InvoiceDetailPage";
import ReportsPage from "./pages/reports/ReportsPage";
import StaffPage from "./pages/staff/StaffPage";
import AuditLogPage from "./pages/audit/AuditLogPage";
import { PERMISSIONS } from "./config/permissions";

// Route guards read the same permission mirror as the sidebar, so a page can
// never be in the menu for a role that cannot open it, or the other way round.
// (They are still courtesy: the server enforces every one of these again.)
const P = PERMISSIONS;
const WRITES_PATIENTS = P.patients.write;
const READS_APPOINTMENTS = P.appointments.read;
const READS_RECORDS = P.medicalRecords.read;
// A consultation is opened by the clinician who works in it. Admin reads
// finished records, but has no business in a live consultation screen.
const RUNS_CONSULTATION = P.medicalRecords.vitals;
const LAB_CATALOGUE = P.labTests.write;
// The bench plus admin oversight; a doctor follows orders from the consultation.
const LAB_WORKLIST = [...new Set([...P.labRequests.process, "admin"])];
const READS_MEDICINES = P.medicines.read;
const PHARMACY = P.pharmacy.read;
// Clinical roles are absent from billing entirely, in the route as well as the
// sidebar: a doctor typing the URL gets the same answer the API would give.
const READS_BILLING = P.invoices.read;
// Any role with at least one report. The page shows only that role's tabs.
const READS_REPORTS = [...new Set(Object.values(P.reports).flat())];
const WRITES_DEPARTMENTS = P.departments.write;
const READS_STAFF = P.employees.read;
const READS_AUDIT = P.auditLogs.read;

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/doctors" element={<DoctorsPage />} />
              <Route path="/patients" element={<PatientsPage />} />
              <Route path="/patients/:id" element={<PatientDetailPage />} />

              <Route element={<ProtectedRoute roles={WRITES_PATIENTS} />}>
                <Route path="/patients/new" element={<PatientFormPage />} />
                <Route path="/patients/:id/edit" element={<PatientFormPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={READS_APPOINTMENTS} />}>
                <Route path="/appointments" element={<AppointmentsPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={READS_RECORDS} />}>
                <Route path="/records/:id" element={<RecordView />} />
              </Route>

              <Route element={<ProtectedRoute roles={RUNS_CONSULTATION} />}>
                <Route path="/consultations/:appointmentId" element={<ConsultationPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={LAB_WORKLIST} />}>
                <Route path="/lab/worklist" element={<LabWorklistPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={LAB_CATALOGUE} />}>
                <Route path="/lab/catalogue" element={<LabCataloguePage />} />
              </Route>

              <Route element={<ProtectedRoute roles={READS_MEDICINES} />}>
                <Route path="/pharmacy/medicines" element={<MedicinesPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={PHARMACY} />}>
                <Route path="/pharmacy/queue" element={<PrescriptionQueuePage />} />
              </Route>

              <Route element={<ProtectedRoute roles={READS_BILLING} />}>
                <Route path="/billing" element={<BillingPage />} />
                <Route path="/billing/:id" element={<InvoiceDetailPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={READS_REPORTS} />}>
                <Route path="/reports" element={<ReportsPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={WRITES_DEPARTMENTS} />}>
                <Route path="/departments" element={<DepartmentsPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={READS_STAFF} />}>
                <Route path="/staff" element={<StaffPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={READS_AUDIT} />}>
                <Route path="/audit" element={<AuditLogPage />} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
