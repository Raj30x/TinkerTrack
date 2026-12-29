import { RootLayout } from '@/components/layout/RootLayout';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import fs from 'node:fs';
import path from 'node:path';
import {
  StudentLoginPage,
  FacultyLoginPage,
  LabAssistantLoginPage,
  AdminLoginPage,
  StudentRegisterPage,
  VerifyEmailPage,
  AccessRequestPage,
} from '@/pages/auth';
import { AuthContext, type AuthContextType } from '@/features/auth/context';
import { authService } from '@/services/auth';
import type { UserProfile, UserRole } from '@/types';

// Mock Sonner toaster
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

// Mock authService
vi.mock('@/services/auth', async () => {
  const actual = await vi.importActual<typeof import('@/services/auth')>('@/services/auth');
  return {
    ...actual,
    authService: {
      ...actual.authService,
      signIn: vi.fn(),
      signInWithRoleCheck: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
      submitAccessRequest: vi.fn(),
      registerFaculty: vi.fn(),
      fetchProfile: vi.fn(),
    },
  };
});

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
    resendVerification: vi.fn(),
    refreshProfile: vi.fn(),
    ...overrides,
  };
}

describe('TinkerTrack Separate Role-Based Authentication Portals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('provides all four sign-in routes directly on the student form', () => {
    render(
      <AuthContext.Provider value={createMockAuthContext()}>
        <MemoryRouter><StudentLoginPage /></MemoryRouter>
      </AuthContext.Provider>
    );
    for (const [name, path] of Object.entries({
      Student: 'student', Faculty: 'faculty', 'Lab Assistant': 'lab-assistant', Administrator: 'admin',
    })) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/login/' + path);
    }
    expect(screen.getByRole('link', { name: /register student account/i })).toHaveAttribute('href', '/register/student');
    expect(screen.queryByRole('link', { name: /view all/i })).not.toBeInTheDocument();
  });

  describe('TASK 2: Student Registration (StudentRegisterPage)', () => {
    it('renders student registration form and enforces Zod validation', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <StudentRegisterPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Student Account Registration')).toBeInTheDocument();
      expect(screen.getByText('Student')).toBeInTheDocument();

      // Submit empty form to trigger validation errors
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(screen.getByText(/full name is required/i)).toBeInTheDocument();
        expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
        expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
      });
    });

    it('sends unconfirmed students to email verification', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext({
        signUp: vi.fn().mockResolvedValue({ needsEmailConfirmation: true }),
      });
      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter initialEntries={['/register/student']}>
            <Routes>
              <Route path="/register/student" element={<StudentRegisterPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );
      await user.type(screen.getByLabelText(/full name/i), 'Student Example');
      await user.type(screen.getByLabelText(/email address/i), 'student@example.org');
      await user.type(screen.getByLabelText(/^password/i), 'SecurePass123');
      await user.type(screen.getByLabelText(/^confirm password/i), 'SecurePass123');
      await user.click(screen.getByRole('button', { name: /create account/i }));
      expect(await screen.findByText('Check your email')).toBeVisible();
      expect(screen.getByText('student@example.org')).toBeVisible();
    });

    it('submits valid student registration and displays confirmation', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext({
        signUp: vi.fn().mockResolvedValue({ needsEmailConfirmation: false }),
      });

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <StudentRegisterPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/full name/i), 'Grace Hopper');
      await user.type(screen.getByLabelText(/email address/i), 'grace@university.edu');
      await user.type(screen.getByLabelText(/student id/i), 'STU-2026-042');
      await user.type(screen.getByLabelText(/department/i), 'Computer Science');
      await user.type(screen.getByLabelText(/^password/i), 'SecurePass123');
      await user.type(screen.getByLabelText(/confirm password/i), 'SecurePass123');

      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(authCtx.signUp).toHaveBeenCalledWith({
          full_name: 'Grace Hopper',
          email: 'grace@university.edu',
          student_id: 'STU-2026-042',
          department: 'Computer Science',
          password: 'SecurePass123',
          confirmPassword: 'SecurePass123',
        });
        expect(screen.getByText('Student Account Registered')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /go to student sign in/i })).toHaveAttribute('href', '/login/student');
      });
    });
  });

  describe('TASK 3 & 4: Access Requests (AccessRequestPage)', () => {
    it('renders faculty access request form and queues submission for admin review', async () => {
      const user = userEvent.setup();
      vi.mocked(authService.registerFaculty).mockResolvedValueOnce({ needsEmailConfirmation: true });

      render(
        <MemoryRouter initialEntries={['/request-access/faculty']}>
          <Routes>
            <Route path="/request-access/faculty" element={<AccessRequestPage initialRole="faculty" />} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('Register Faculty Account')).toBeInTheDocument();
      expect(screen.getByText('Faculty')).toBeInTheDocument();

      await user.type(screen.getByLabelText(/full name/i), 'Prof. Donald Knuth');
      await user.type(screen.getByLabelText(/email address/i), 'knuth@university.edu');
      await user.type(screen.getByLabelText(/faculty \/ employee id/i), 'FAC-9001');
      await user.type(screen.getByLabelText(/department/i), 'Computer Science');
      await user.type(screen.getByLabelText(/justification/i), 'Teaching EE201 introductory hardware laboratory courses.');

      await user.type(screen.getByLabelText('Password', { exact: true }), 'Faculty1234');
      await user.type(screen.getByLabelText('Confirm password', { exact: true }), 'Faculty1234');
      await user.click(screen.getByRole('button', { name: /register and request access/i }));

      await waitFor(() => {
        expect(authService.registerFaculty).toHaveBeenCalledWith(
          expect.objectContaining({
            full_name: 'Prof. Donald Knuth',
            email: 'knuth@university.edu',
            requested_role: 'faculty',
          }), 'Faculty1234'
        );
        expect(screen.getByText('Access Request Queued')).toBeInTheDocument();
        expect(screen.getByText(/pending administrator review/i)).toBeInTheDocument();
      });
    });

    it('keeps applicants out of the workspace until the profile becomes faculty', () => {
      const refreshProfile = vi.fn().mockResolvedValue(undefined);
      const view = (role: UserRole) => (
        <AuthContext.Provider value={createMockAuthContext({
          role, refreshProfile, isAuthenticated: true, isStaff: role === 'faculty', isStudent: false,
        })}>
          <MemoryRouter initialEntries={['/borrowing']}>
            <Routes>
              <Route element={<RootLayout />}>
                <Route path="/borrowing" element={<h1>Borrowing workspace</h1>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );
      const { rerender } = render(view('member'));
      expect(screen.getByRole('heading', { name: 'Faculty access review' })).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Borrowing workspace' })).not.toBeInTheDocument();

      rerender(view('faculty'));
      expect(screen.getByRole('heading', { name: 'Borrowing workspace' })).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Faculty access review' })).not.toBeInTheDocument();
    });

    it('resets the staff form when switching paths and submits the selected staff request', async () => {
      const user = userEvent.setup();
      render(
        <MemoryRouter initialEntries={['/request-access/faculty']}>
          <Routes>
            <Route path="/request-access/faculty" element={<AccessRequestPage initialRole="faculty" />} />
            <Route path="/request-access/lab-assistant" element={<AccessRequestPage initialRole="lab_assistant" />} />
          </Routes>
        </MemoryRouter>
      );
      await user.type(screen.getByLabelText(/full name/i), 'Faculty Member');
      await user.click(screen.getByRole('link', { name: 'Lab Assistant' }));
      expect(screen.getByLabelText(/full name/i)).toHaveValue('');
      await user.type(screen.getByLabelText(/full name/i), 'Lab Staff');
      await user.type(screen.getByLabelText(/email address/i), 'staff@example.org');
      await user.type(screen.getByLabelText(/staff .* id/i), 'LAB-100');
      await user.type(screen.getByLabelText(/department/i), 'ECE');
      await user.type(screen.getByLabelText(/justification/i), 'Handle returns');
      await user.click(screen.getByRole('button', { name: /submit request/i }));
      expect(authService.submitAccessRequest).toHaveBeenCalledWith(
        expect.objectContaining({ requested_role: 'lab_assistant', full_name: 'Lab Staff' })
      );
    });

    it('renders lab assistant access request form', () => {
      render(
        <MemoryRouter initialEntries={['/request-access/lab-assistant']}>
          <Routes>
            <Route path="/request-access/lab-assistant" element={<AccessRequestPage initialRole="lab_assistant" />} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('Request Lab Assistant Access')).toBeInTheDocument();
      expect(screen.getByText('Lab Assistant')).toBeInTheDocument();
    });
  });

  describe('TASK 5 & 6: Role Verification & Role Mismatch Rejection', () => {
    it('clears passwords and updates the active portal when switching roles', async () => {
      const user = userEvent.setup();
      render(
        <AuthContext.Provider value={createMockAuthContext()}>
          <MemoryRouter initialEntries={['/login/student']}>
            <Routes>
              <Route path="/login/student" element={<StudentLoginPage />} />
              <Route path="/login/faculty" element={<FacultyLoginPage />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      );
      expect(screen.getByRole('link', { name: 'Student' })).toHaveAttribute('aria-current', 'page');
      await user.type(screen.getByLabelText('Password'), 'Temporary123');
      await user.click(screen.getByRole('link', { name: 'Faculty' }));
      expect(screen.getByRole('link', { name: 'Faculty' })).toHaveAttribute('aria-current', 'page');
      expect(screen.getByLabelText('Password')).toHaveValue('');
      expect(screen.getByRole('link', { name: /forgot password/i })).toHaveAttribute('href', '/forgot-password');
      expect(screen.getByRole('link', { name: /register faculty account/i })).toHaveAttribute('href', '/request-access/faculty');
    });

    it('renders Administrator login without public registration link', () => {
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <AdminLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Administrator Portal')).toBeInTheDocument();
      expect(screen.getByText('Administrator')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /register/i })).not.toBeInTheDocument();
      expect(screen.queryByText(/administrator accounts are created/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /view all/i })).not.toBeInTheDocument();
    });

    it('renders Faculty login with role badge and access request action', () => {
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <FacultyLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Faculty Portal')).toBeInTheDocument();
      expect(screen.getByText('Faculty')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /register faculty account/i })).toHaveAttribute(
        'href',
        '/request-access/faculty'
      );
    });

    it('renders Lab Assistant login with role badge and access request action', () => {
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <LabAssistantLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Lab Assistant Portal')).toBeInTheDocument();
      expect(screen.getByText('Lab Assistant')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /submit access request/i })).toHaveAttribute(
        'href',
        '/request-access/lab-assistant'
      );
    });

    it('rejects access when user role does not match selected portal', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext({
        signIn: vi.fn().mockRejectedValueOnce(
          new Error('Role Mismatch: Your account possesses "Student" privileges. Please use the Student Portal.')
        ),
      });

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <AdminLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/email address/i), 'student@university.edu');
      await user.type(screen.getByLabelText(/^password/i), 'Password123');
      await user.click(screen.getByRole('button', { name: /^sign in$/i }));

      await waitFor(() => {
        expect(authCtx.signIn).toHaveBeenCalledWith(
          { email: 'student@university.edu', password: 'Password123' },
          'admin'
        );
        // Confirms role mismatch rejection alert is displayed with link to correct portal
        expect(screen.getByText(/wrong portal/i)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /go to student portal/i })).toHaveAttribute('href', '/login/student');
      });
    });

    it('allows successful login when role matches portal', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext({
        signIn: vi.fn().mockResolvedValueOnce(undefined),
      });

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <StudentLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/email address/i), 'student@university.edu');
      await user.type(screen.getByLabelText(/^password/i), 'StudentPass123');
      await user.click(screen.getByRole('button', { name: /^sign in$/i }));

      await waitFor(() => {
        expect(authCtx.signIn).toHaveBeenCalledWith(
          { email: 'student@university.edu', password: 'StudentPass123' },
          'student'
        );
      });
    });
  });

  describe('TASK 8: Forward Migration & Database Security Invariants', () => {
    const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
    const fixMigration = '20261016020000_fix_registration_trigger.sql';
    const migrationPath = path.join(migrationsDir, fixMigration);
    const content = fs.readFileSync(migrationPath, 'utf-8');

    it('contains grants for supabase_auth_admin to prevent GoTrue trigger failures while revoking direct profile table writes', () => {
      expect(content).toMatch(/GRANT USAGE ON SCHEMA public TO supabase_auth_admin/i);
      expect(content).toMatch(/GRANT EXECUTE ON FUNCTION public\.handle_new_user\(\) TO supabase_auth_admin/i);
      expect(content).toMatch(/GRANT EXECUTE ON FUNCTION public\.prevent_profile_privilege_escalation\(\) TO supabase_auth_admin/i);
      expect(content).toMatch(/REVOKE INSERT, UPDATE, DELETE ON public\.profiles FROM supabase_auth_admin/i);
      expect(content).toMatch(/ALTER FUNCTION public\.handle_new_user\(\) OWNER TO postgres/i);
    });

    it('strictly forbids incorrect schema-qualification of special SQL expressions (COALESCE, NULLIF, GREATEST, LEAST)', () => {
      // These are SQL language constructs in PostgreSQL and will fail if called as pg_catalog functions
      expect(content).not.toMatch(/pg_catalog\.nullif/i);
      expect(content).not.toMatch(/pg_catalog\.coalesce/i);
      expect(content).not.toMatch(/pg_catalog\.greatest/i);
      expect(content).not.toMatch(/pg_catalog\.least/i);

      // Must use standard unqualified constructs
      expect(content).toMatch(/v_full_name := COALESCE\(/i);
      expect(content).toMatch(/NULLIF\(pg_catalog\.btrim/i);
      expect(content).toMatch(/NULLIF\(pg_catalog\.split_part/i);
    });

    it('implements fail-safe handle_new_user with error propagation and conflict handling', () => {
      expect(content).toMatch(/CREATE OR REPLACE FUNCTION public\.handle_new_user\(\)/i);
      expect(content).toMatch(/'Student Member'/i);
      // Ensures profile creation errors propagate instead of silently swallowing them
      expect(content).not.toMatch(/EXCEPTION WHEN OTHERS THEN/i);
      expect(content).not.toMatch(/RAISE WARNING 'handle_new_user failed/i);
      expect(content).toMatch(/ON CONFLICT \(id\) DO UPDATE SET/i);
    });

    it('verifies that all columns inserted into public.profiles exist and receive valid values', () => {
      const requiredColumns = [
        'id',
        'email',
        'full_name',
        'student_or_staff_id',
        'role',
        'department',
        'phone',
        'created_at',
        'updated_at',
      ];
      for (const col of requiredColumns) {
        expect(content).toMatch(new RegExp(`\\b${col}\\b`, 'i'));
      }
      expect(content).toMatch(/'student'::public\.user_role/i);
    });

    it('creates public.access_requests table with RLS policies, role constraints, and admin approval procedures', () => {
      expect(content).toMatch(/CREATE TABLE IF NOT EXISTS public\.access_requests/i);
      expect(content).toMatch(/chk_access_requested_role CHECK \(requested_role IN \('faculty', 'lab_assistant'\)\)/i);
      expect(content).toMatch(/ALTER TABLE public\.access_requests ENABLE ROW LEVEL SECURITY;/i);
      expect(content).toMatch(/CREATE POLICY "access_requests_insert_public" ON public\.access_requests/i);
      expect(content).toMatch(/CREATE POLICY "access_requests_select_admin" ON public\.access_requests/i);
      expect(content).toMatch(/CREATE POLICY "access_requests_update_admin" ON public\.access_requests/i);
      expect(content).toMatch(/CREATE POLICY "access_requests_delete_admin" ON public\.access_requests/i);
      expect(content).toMatch(/CREATE OR REPLACE FUNCTION public\.approve_access_request/i);
      expect(content).toMatch(/CREATE OR REPLACE FUNCTION public\.reject_access_request/i);
    });
  });
});

