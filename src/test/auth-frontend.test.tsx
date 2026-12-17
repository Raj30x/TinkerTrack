import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { StudentLoginPage } from '@/pages/auth/StudentLoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AuthContext, type AuthContextType } from '@/features/auth/context';
import type { UserProfile, UserRole } from '@/types';

// Mock Sonner toaster
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

function createMockAuthContext(overrides: Partial<AuthContextType> = {}): AuthContextType {
  const defaultUser: UserProfile = {
    id: 'usr-student-01',
    email: 'student@university.edu',
    full_name: 'Jane Student',
    role: 'student',
    department: 'Electrical Engineering',
    student_id: 'STU-2026-001',
    phone: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };

  const defaultRole: UserRole = overrides.role || overrides.user?.role || defaultUser.role;

  return {
    session: null,
    user: defaultUser,
    profile: null,
    role: defaultRole,
    isAuthenticated: false,
    isLoading: false,
    isConfigured: true,
    isAdmin: defaultRole === 'admin',
    isLabAssistant: defaultRole === 'lab_assistant',
    isStaff: defaultRole === 'admin' || defaultRole === 'lab_assistant' || defaultRole === 'faculty',
    isStudent: defaultRole === 'student',
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    resetPassword: vi.fn(),
    updatePassword: vi.fn(),
    refreshProfile: vi.fn(),
    resendVerification: vi.fn(),
    ...overrides,
  };
}

describe('Frontend Authentication Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('StudentLoginPage', () => {
    it('opens the dashboard even when login carries the previous admin destination', () => {
      render(
        <AuthContext.Provider value={createMockAuthContext({ isAuthenticated: true, role: 'student' })}>
          <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: { pathname: '/users' } } }]}>
            <Routes>
              <Route path="/login" element={<StudentLoginPage />} />
              <Route path="/" element={<div>Student dashboard</div>} />
              <Route path="/users" element={<div>Admin users</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );
      expect(screen.getByText('Student dashboard')).toBeVisible();
    });

    it('renders email, password inputs, submit button, and unmask toggle', () => {
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <StudentLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Student Portal')).toBeInTheDocument();
      expect(screen.getByLabelText(/^email address$/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^sign in$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /show password/i })).toBeInTheDocument();
    });

    it('toggles password unmasking accessibility state', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <StudentLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      const passwordInput = screen.getByLabelText(/^password/i);
      const toggleButton = screen.getByRole('button', { name: /show password/i });

      expect(passwordInput).toHaveAttribute('type', 'password');
      expect(toggleButton).toHaveAttribute('aria-pressed', 'false');

      await user.click(toggleButton);

      expect(passwordInput).toHaveAttribute('type', 'text');
      expect(toggleButton).toHaveAttribute('aria-pressed', 'true');
    });

    it('validates email format and displays error message', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <StudentLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/^email address$/i), 'not-an-email');
      await user.type(screen.getByLabelText(/^password/i), '123456');
      await user.click(screen.getByRole('button', { name: /^sign in$/i }));

      await waitFor(() => {
        expect(screen.getByText(/valid email address/i)).toBeInTheDocument();
      });
      expect(authCtx.signIn).not.toHaveBeenCalled();
    });

    it('submits valid credentials through auth context', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <StudentLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/^email address$/i), 'student@university.edu');
      await user.type(screen.getByLabelText(/^password/i), 'Secret123!');
      await user.click(screen.getByRole('button', { name: /^sign in$/i }));

      await waitFor(() => {
        expect(authCtx.signIn).toHaveBeenCalledWith({
          email: 'student@university.edu',
          password: 'Secret123!',
        }, 'student');
      });
    });
  });

  describe('RegisterPage', () => {
    it('strictly omits role selection field so all users register equally', () => {
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <RegisterPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      // Verify no role dropdown or selection exists â€” all users register equally
      expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('combobox', { name: /role/i })).not.toBeInTheDocument();

      // Verify clean universal registration header and button
      expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Create account/i })).toBeInTheDocument();
    });

    it('validates password mismatch on registration', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <RegisterPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/full name/i), 'Ada Lovelace');
      await user.type(screen.getByLabelText(/email address/i), 'ada@university.edu');
      await user.type(screen.getByLabelText(/^password/i), 'Password123!');
      await user.type(screen.getByLabelText(/confirm password/i), 'Mismatch999!');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
      });
      expect(authCtx.signUp).not.toHaveBeenCalled();
    });

    it('submits valid registration without role injection', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext();
      authCtx.signUp = vi.fn().mockResolvedValue({ needsEmailConfirmation: false });

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <RegisterPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/full name/i), 'Ada Lovelace');
      await user.type(screen.getByLabelText(/email address/i), 'ada@university.edu');
      await user.type(screen.getByLabelText(/student.*id/i), 'STU-2026-999');
      await user.type(screen.getByLabelText(/department/i), 'Computer Engineering');
      await user.type(screen.getByLabelText(/^password/i), 'Password123!');
      await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(authCtx.signUp).toHaveBeenCalledWith({
          full_name: 'Ada Lovelace',
          email: 'ada@university.edu',
          student_id: 'STU-2026-999',
          department: 'Computer Engineering',
          password: 'Password123!',
          confirmPassword: 'Password123!',
        });
      });
    });
  });

  describe('ForgotPasswordPage and ResetPasswordPage', () => {
    it('dispatches password reset request', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <ForgotPasswordPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/^email$/i), 'user@university.edu');
      await user.click(screen.getByRole('button', { name: /send recovery link/i }));

      await waitFor(() => {
        expect(authCtx.resetPassword).toHaveBeenCalledWith('user@university.edu');
        expect(screen.getByText('Recovery link sent')).toBeInTheDocument();
      });
    });

    it('updates password when submitted on ResetPasswordPage', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <ResetPasswordPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/^new password/i), 'NewPassword123!');
      await user.type(screen.getByLabelText(/confirm new password/i), 'NewPassword123!');
      await user.click(screen.getByRole('button', { name: /update password/i }));

      await waitFor(() => {
        expect(authCtx.updatePassword).toHaveBeenCalledWith('NewPassword123!');
        expect(screen.getByText('Password updated')).toBeInTheDocument();
      });
    });
  });

  describe('ProtectedRoute Authorization Enforcement', () => {
    it('displays loading state while resolving authentication', () => {
      const authCtx = createMockAuthContext({ isLoading: true });

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <ProtectedRoute>
              <div>Protected Content</div>
            </ProtectedRoute>
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByTestId('auth-loading-state')).toBeInTheDocument();
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('redirects unauthenticated users to /login', () => {
      const authCtx = createMockAuthContext({ isAuthenticated: false });

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <div>Protected Content</div>
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<div>Login Page Target</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Login Page Target')).toBeInTheDocument();
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('returns a student visiting a saved admin URL to the dashboard', () => {
      const authCtx = createMockAuthContext({
        isAuthenticated: true,
        role: 'student',
      });

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter initialEntries={['/users']}>
            <Routes>
              <Route path="/users" element={<ProtectedRoute allowedRoles={['admin']}><div>Admin Only Management</div></ProtectedRoute>} />
              <Route path="/" element={<div>Student dashboard</div>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Student dashboard')).toBeInTheDocument();
      expect(screen.queryByText('Admin Only Management')).not.toBeInTheDocument();
    });

    it('renders protected child component when role satisfies requirement', () => {
      const authCtx = createMockAuthContext({
        isAuthenticated: true,
        role: 'admin',
        isAdmin: true,
      });

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <ProtectedRoute allowedRoles={['admin']}>
              <div>Admin Only Management</div>
            </ProtectedRoute>
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Admin Only Management')).toBeInTheDocument();
      expect(screen.queryByText('Restricted Laboratory Access')).not.toBeInTheDocument();
    });
  });
});
