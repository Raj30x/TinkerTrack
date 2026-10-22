import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { StudentDashboardPage } from '@/pages/StudentDashboardPage';
import { useAuth } from '@/hooks/useAuth';
import { InventoryPage } from '@/pages/InventoryPage';

function RoleAwareDashboard() {
  const { isStudent } = useAuth();
  return isStudent ? <StudentDashboardPage /> : <DashboardPage />;
}
import { BorrowingPage } from '@/pages/BorrowingPage';
import { UsersPage } from '@/pages/UsersPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import {
  LoginPage,
  RegisterPage,
  VerifyEmailPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  AuthLandingPage,
  StudentLoginPage,
  FacultyLoginPage,
  LabAssistantLoginPage,
  AdminLoginPage,
  StudentRegisterPage,
  AccessRequestPage,
} from '@/pages/auth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

export const routes: RouteObject[] = [
  {
    path: '/auth',
    element: <AuthLandingPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/login/student',
    element: <StudentLoginPage />,
  },
  {
    path: '/login/faculty',
    element: <FacultyLoginPage />,
  },
  {
    path: '/login/lab-assistant',
    element: <LabAssistantLoginPage />,
  },
  {
    path: '/login/admin',
    element: <AdminLoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/register/student',
    element: <StudentRegisterPage />,
  },
  {
    path: '/request-access/faculty',
    element: <AccessRequestPage initialRole="faculty" />,
  },
  {
    path: '/request-access/lab-assistant',
    element: <AccessRequestPage initialRole="lab_assistant" />,
  },
  {
    path: '/verify-email',
    element: <VerifyEmailPage />,
  },
  {
    path: '/forgot-password',
    element: <ForgotPasswordPage />,
  },
  {
    path: '/reset-password',
    element: <ResetPasswordPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <RoleAwareDashboard />,
      },
      {
        path: 'inventory',
        element: <InventoryPage />,
      },
      {
        path: 'borrowing',
        element: <BorrowingPage />,
      },
      {
        path: 'requests',
        element: <Navigate to="/borrowing" replace />,
      },
      {
        path: 'users',
        element: (
          <ProtectedRoute allowedRoles={['admin']}>
            <UsersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'reports',
        element: (
          <ProtectedRoute allowedRoles={['admin', 'lab_assistant', 'faculty']}>
            <ReportsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
];

export const router = createBrowserRouter(routes);

export default router;
