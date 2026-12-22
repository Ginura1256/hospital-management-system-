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

const WRITES_PATIENTS = ["admin", "receptionist", "nurse"];
const READS_APPOINTMENTS = ["admin", "receptionist", "nurse", "doctor"];
const READS_RECORDS = ["admin", "doctor", "nurse"];
// A consultation is opened by the clinician who works in it. Admin reads
// finished records, but has no business in a live consultation screen.
const RUNS_CONSULTATION = ["doctor", "nurse"];
const LAB_CATALOGUE = ["admin", "lab"];
const LAB_WORKLIST = ["admin", "lab"];
const READS_MEDICINES = ["admin", "pharmacist", "doctor"];
const PHARMACY = ["admin", "pharmacist"];
// Clinical roles are absent from billing entirely, in the route as well as the
// sidebar: a doctor typing the URL gets the same answer the API would give.
const READS_BILLING = ["admin", "accountant", "receptionist"];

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

              <Route element={<ProtectedRoute roles={["admin"]} />}>
                <Route path="/departments" element={<DepartmentsPage />} />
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
