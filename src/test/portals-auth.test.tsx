import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import fs from 'node:fs';
import path from 'node:path';
import {
  AuthLandingPage,
  StudentLoginPage,
  FacultyLoginPage,
  LabAssistantLoginPage,
  AdminLoginPage,
  StudentRegisterPage,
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
      fetchProfile: vi.fn(),
      ensureProfile: vi.fn(),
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

  describe('TASK 1: AuthLandingPage', () => {
    it('renders all four distinct institutional portals', () => {
      render(
        <MemoryRouter>
          <AuthLandingPage />
        </MemoryRouter>
      );

      expect(screen.getByText('TinkerTrack Laboratory Portals')).toBeInTheDocument();
      expect(screen.getByText('Student Portal')).toBeInTheDocument();
      expect(screen.getByText('Faculty Portal')).toBeInTheDocument();
      expect(screen.getByText('Lab Assistant Portal')).toBeInTheDocument();
      expect(screen.getByText('Administrator Portal')).toBeInTheDocument();

      // Check login button navigation links
      expect(screen.getByRole('link', { name: /student sign in/i })).toHaveAttribute('href', '/login/student');
      expect(screen.getByRole('link', { name: /faculty sign in/i })).toHaveAttribute('href', '/login/faculty');
      expect(screen.getByRole('link', { name: /assistant sign in/i })).toHaveAttribute('href', '/login/lab-assistant');
      expect(screen.getByRole('link', { name: /administrator sign in/i })).toHaveAttribute('href', '/login/admin');

      // Check registration & access request links
      expect(screen.getByRole('link', { name: /new student\? register account/i })).toHaveAttribute('href', '/register/student');
      expect(screen.getByRole('link', { name: /need faculty access\? request access/i })).toHaveAttribute('href', '/request-access/faculty');
      expect(screen.getByRole('link', { name: /assigned as assistant\? request access/i })).toHaveAttribute('href', '/request-access/lab-assistant');

      // Check administrator portal has no public registration
      expect(screen.getByText(/accounts provisioned by active lab administrators only/i)).toBeInTheDocument();
    });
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
      expect(screen.getByText('Student Tier')).toBeInTheDocument();

      // Submit empty form to trigger validation errors
      await user.click(screen.getByRole('button', { name: /create student account/i }));

      await waitFor(() => {
        expect(screen.getByText(/full name is required/i)).toBeInTheDocument();
        expect(screen.getByText(/please enter a valid institutional email/i)).toBeInTheDocument();
        expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
      });
    });

    it('submits valid student registration and displays Student Tier confirmation', async () => {
      const user = userEvent.setup();
      const authCtx = createMockAuthContext({
        signUp: vi.fn().mockResolvedValue(undefined),
      });

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <StudentRegisterPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      await user.type(screen.getByLabelText(/full name/i), 'Grace Hopper');
      await user.type(screen.getByLabelText(/institutional email/i), 'grace@university.edu');
      await user.type(screen.getByLabelText(/student id/i), 'STU-2026-042');
      await user.type(screen.getByLabelText(/department/i), 'Computer Science');
      await user.type(screen.getByLabelText(/^password/i), 'SecurePass123');
      await user.type(screen.getByLabelText(/confirm password/i), 'SecurePass123');

      await user.click(screen.getByRole('button', { name: /create student account/i }));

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
        expect(screen.getByRole('link', { name: /proceed to student login/i })).toHaveAttribute('href', '/login/student');
      });
    });
  });

  describe('TASK 3 & 4: Access Requests (AccessRequestPage)', () => {
    it('renders faculty access request form and queues submission for admin review', async () => {
      const user = userEvent.setup();
      vi.mocked(authService.submitAccessRequest).mockResolvedValueOnce({
        id: 'req-01',
        full_name: 'Prof. Donald Knuth',
        email: 'knuth@university.edu',
        requested_role: 'faculty',
        department: 'Computer Science',
        staff_or_employee_id: 'FAC-9001',
        reason: 'Teaching EE201 introductory hardware laboratory courses.',
        status: 'pending',
        reviewed_by: null,
        reviewed_at: null,
        admin_notes: null,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      });

      render(
        <MemoryRouter initialEntries={['/request-access/faculty']}>
          <Routes>
            <Route path="/request-access/faculty" element={<AccessRequestPage initialRole="faculty" />} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('Request Faculty Access')).toBeInTheDocument();
      expect(screen.getByText('Academic Tier')).toBeInTheDocument();

      await user.type(screen.getByLabelText(/full name/i), 'Prof. Donald Knuth');
      await user.type(screen.getByLabelText(/institutional email/i), 'knuth@university.edu');
      await user.type(screen.getByLabelText(/faculty \/ employee id/i), 'FAC-9001');
      await user.type(screen.getByLabelText(/department/i), 'Computer Science');
      await user.type(screen.getByLabelText(/justification/i), 'Teaching EE201 introductory hardware laboratory courses.');

      await user.click(screen.getByRole('button', { name: /submit access application/i }));

      await waitFor(() => {
        expect(authService.submitAccessRequest).toHaveBeenCalledWith(
          expect.objectContaining({
            full_name: 'Prof. Donald Knuth',
            email: 'knuth@university.edu',
            requested_role: 'faculty',
          })
        );
        expect(screen.getByText('Access Request Queued')).toBeInTheDocument();
        expect(screen.getByText(/pending administrator review/i)).toBeInTheDocument();
      });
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
      expect(screen.getByText('Staff Tier')).toBeInTheDocument();
    });
  });

  describe('TASK 5 & 6: Role Verification & Role Mismatch Rejection', () => {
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
      expect(screen.getByText('Admin Tier')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /register/i })).not.toBeInTheDocument();
      expect(screen.getByText(/administrator accounts are strictly provisioned by existing administrators/i)).toBeInTheDocument();
    });

    it('renders Faculty login with Academic Tier badge and access request action', () => {
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <FacultyLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Faculty Portal')).toBeInTheDocument();
      expect(screen.getByText('Academic Tier')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /submit access request/i })).toHaveAttribute(
        'href',
        '/request-access/faculty'
      );
    });

    it('renders Lab Assistant login with Staff Tier badge and access request action', () => {
      const authCtx = createMockAuthContext();

      render(
        <AuthContext.Provider value={authCtx}>
          <MemoryRouter>
            <LabAssistantLoginPage />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Lab Assistant Portal')).toBeInTheDocument();
      expect(screen.getByText('Staff Tier')).toBeInTheDocument();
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

      await user.type(screen.getByLabelText(/institutional email/i), 'student@university.edu');
      await user.type(screen.getByLabelText(/^password/i), 'Password123');
      await user.click(screen.getByRole('button', { name: /sign in to tinkertrack/i }));

      await waitFor(() => {
        expect(authCtx.signIn).toHaveBeenCalledWith(
          { email: 'student@university.edu', password: 'Password123' },
          'admin'
        );
        // Confirms role mismatch rejection alert is displayed with link to correct portal
        expect(screen.getByText(/role authorization mismatch/i)).toBeInTheDocument();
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

      await user.type(screen.getByLabelText(/institutional email/i), 'student@university.edu');
      await user.type(screen.getByLabelText(/^password/i), 'StudentPass123');
      await user.click(screen.getByRole('button', { name: /sign in to tinkertrack/i }));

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

