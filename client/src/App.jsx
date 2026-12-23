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
import AdmissionsPage from "./pages/admissions/AdmissionsPage";
import WardsPage from "./pages/wards/WardsPage";
import { ROUTE_ROLES as R } from "./config/routeAccess";

// Route guards come from config/routeAccess.js, the same table the login page
// uses to decide whether it may return a user to the page they came from.
// (They are still courtesy: the server enforces every one of these again.)
const WRITES_PATIENTS = R.writesPatients;
const READS_APPOINTMENTS = R.appointments;
const READS_RECORDS = R.records;
const RUNS_CONSULTATION = R.consultation;
const LAB_CATALOGUE = R.labCatalogue;
const LAB_WORKLIST = R.labWorklist;
const READS_MEDICINES = R.medicines;
const PHARMACY = R.pharmacyQueue;
const READS_BILLING = R.billing;
const READS_REPORTS = R.reports;
const WRITES_DEPARTMENTS = R.departments;
const READS_STAFF = R.staff;
const READS_AUDIT = R.audit;
const READS_ADMISSIONS = R.admissions;
const MANAGES_WARDS = R.wards;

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

              <Route element={<ProtectedRoute roles={READS_ADMISSIONS} />}>
                <Route path="/admissions" element={<AdmissionsPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={MANAGES_WARDS} />}>
                <Route path="/wards" element={<WardsPage />} />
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
