import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/auth/auth-context';
import ProtectedRoute from '@/auth/ProtectedRoute';
import PlaceholderPage from '@/components/PlaceholderPage';
import AdminPage from '@/features/admin/AdminPage';
import LoginPage from '@/features/auth/LoginPage';
import { BillingPage } from '@/features/billing';
import DashboardPage from '@/features/dashboard/DashboardPage';
import { PatientDoctorBookingTab } from '@/features/doctors/PatientDoctorBookingTab';
import { LinkPatientPage, PatientsPage, RegisterPage } from '@/features/patients';
import { DispensePage, InventoryPage } from '@/features/pharmacy';
import { MyAppointmentsPage, MyHistoryPage, VisitDetailPage } from '@/features/portal';
import PatientLayout from '@/layouts/PatientLayout';
import StaffLayout from '@/layouts/StaffLayout';
import NotFoundPage from '@/pages/NotFoundPage';
import { defaultPathForRole } from '@/shared/constants/navigation';
import { Role } from '@/shared/types/enums';
import { ReceptionQueuePage } from '@/features/appointments/ReceptionQueuePage';

interface PlaceholderRoute {
  path: string;
  title: string;
  owner: string;
  roles: Role[];
}

// Các màn hình thuộc TV2-TV5: route đã khai báo sẵn, thay element khi hoàn thiện.
const PLACEHOLDER_ROUTES: PlaceholderRoute[] = [
  {
    path: 'doctor/queue',
    title: 'Danh sách chờ khám',
    owner: 'TV4',
    roles: [Role.Doctor],
  },
  {
    path: 'doctor/examination',
    title: 'Phiếu khám bệnh',
    owner: 'TV4',
    roles: [Role.Doctor],
  },
];

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? defaultPathForRole(user.role) : '/login'} replace />;
}

function RoleLayout() {
  const { user } = useAuth();
  return user?.role === Role.Patient ? <PatientLayout /> : <StaffLayout />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        element={
          <ProtectedRoute>
            <RoleLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRedirect />} />
        <Route
          path="dashboard"
          element={
            <ProtectedRoute allowedRoles={[Role.Admin]}>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin"
          element={
            <ProtectedRoute allowedRoles={[Role.Admin]}>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="patients"
          element={
            <ProtectedRoute allowedRoles={[Role.Receptionist, Role.Admin]}>
              <PatientsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="billing"
          element={
            <ProtectedRoute allowedRoles={[Role.Receptionist, Role.Admin]}>
              <BillingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="booking"
          element={
            <ProtectedRoute allowedRoles={[Role.Patient]}>
              <PatientDoctorBookingTab />
            </ProtectedRoute>
          }
        />
        <Route
          path="my-history"
          element={
            <ProtectedRoute allowedRoles={[Role.Patient]}>
              <MyHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="my-history/:patientId"
          element={
            <ProtectedRoute allowedRoles={[Role.Patient, Role.Doctor, Role.Admin]}>
              <MyHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="reception"
          element={
            <ProtectedRoute allowedRoles={[Role.Receptionist, Role.Admin]}>
              <ReceptionQueuePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="my-history/visits/:medicalRecordId"
          element={
            <ProtectedRoute allowedRoles={[Role.Patient, Role.Doctor, Role.Admin]}>
              <VisitDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="link-patient"
          element={
            <ProtectedRoute allowedRoles={[Role.Patient]}>
              <LinkPatientPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="my-appointments"
          element={
            <ProtectedRoute allowedRoles={[Role.Patient, Role.Receptionist, Role.Admin]}>
              <MyAppointmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="pharmacy/dispense"
          element={
            <ProtectedRoute allowedRoles={[Role.Pharmacist]}>
              <DispensePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="pharmacy/inventory"
          element={
            <ProtectedRoute allowedRoles={[Role.Pharmacist]}>
              <InventoryPage />
            </ProtectedRoute>
          }
        />

        {PLACEHOLDER_ROUTES.map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={
              <ProtectedRoute allowedRoles={route.roles}>
                <PlaceholderPage title={route.title} owner={route.owner} />
              </ProtectedRoute>
            }
          />
        ))}

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
