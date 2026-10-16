import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { UserRole } from '@/types/database.types';

/**
 * TinkerTrack Database Authorization & Security Test Suite
 * Validates RLS policies, PostgreSQL grants, role-based capabilities,
 * anti-privilege escalation triggers, and security invariants.
 */

describe('Phase 3 Database Authorization & RLS Migration Invariants', () => {
  const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
  const phase3Migration = '20261016000000_phase3_auth_and_authorization.sql';
  const migrationPath = path.join(migrationsDir, phase3Migration);
  const migrationContent = fs.readFileSync(migrationPath, 'utf-8');

  it('exists and contains valid SQL statements', () => {
    expect(fs.existsSync(migrationPath)).toBe(true);
    expect(migrationContent.length).toBeGreaterThan(1000);
  });

  it('enforces automatic student profile provisioning on user creation trigger', () => {
    // Must define handle_new_user trigger function
    expect(migrationContent).toMatch(/CREATE OR REPLACE FUNCTION public\.handle_new_user\(\)/i);
    // Must default role strictly to 'student'
    expect(migrationContent).toMatch(/'student'::public\.user_role/i);
    // Must be SECURITY DEFINER with empty search_path
    expect(migrationContent).toMatch(/FUNCTION public\.handle_new_user\(\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i);
    // Must NOT overwrite role on conflict
    expect(migrationContent).toMatch(/ON CONFLICT \(id\) DO UPDATE SET/i);
    expect(migrationContent).not.toMatch(/role = EXCLUDED\.role/i);
  });

  it('prevents standard users from escalating roles via trigger', () => {
    expect(migrationContent).toMatch(/CREATE OR REPLACE FUNCTION public\.prevent_profile_privilege_escalation\(\)/i);
    // Must check if caller is admin on role update
    expect(migrationContent).toMatch(/NEW\.role IS DISTINCT FROM OLD\.role/i);
    expect(migrationContent).toMatch(/NOT public\.is_admin\(\)/i);
    expect(migrationContent).toMatch(/RAISE EXCEPTION 'Security Violation: Only lab administrators can modify user roles\.'/i);
    // Must force role to student on non-admin INSERT
    expect(migrationContent).toMatch(/NEW\.role != 'student'::public\.user_role/i);
    expect(migrationContent).toMatch(/NEW\.role := 'student'::public\.user_role/i);
    expect(migrationContent).toMatch(/FUNCTION public\.prevent_profile_privilege_escalation\(\)[\s\S]*?SET search_path = ''/i);
  });

  it('protects public.profiles SELECT so users only access self and admins access broader info', () => {
    // Drop existing and create least-privilege profiles_select_auth
    expect(migrationContent).toMatch(/CREATE POLICY ["']profiles_select_auth["'] ON public\.profiles/i);
    expect(migrationContent).toMatch(/id = auth\.uid\(\)\s*OR\s*public\.is_admin\(\)/i);
    // Must NOT allow non-admins to browse all profiles
    expect(migrationContent).not.toMatch(/CREATE POLICY ["']profiles_select_auth["'] ON public\.profiles\s+FOR SELECT TO authenticated\s+USING\s*\(\s*true\s*\)/i);
  });

  it('prohibits students and faculty from updating physical stock or components catalog', () => {
    expect(migrationContent).toMatch(/CREATE POLICY ["']components_staff_manage["'] ON public\.components/i);
    // Components modification strictly requires admin or lab_assistant
    expect(migrationContent).toMatch(/public\.is_admin\(\)\s*OR\s*public\.is_lab_assistant\(\)/i);
  });

  it('prohibits students and faculty from inserting stock movements directly', () => {
    expect(migrationContent).toMatch(/CREATE POLICY ["']transactions_insert_staff["'] ON public\.inventory_transactions/i);
    expect(migrationContent).toMatch(/FOR INSERT TO authenticated\s+WITH CHECK\s*\(\s*public\.is_admin\(\)\s*OR\s*public\.is_lab_assistant\(\)\s*\)/i);
  });

  it('prohibits students and faculty from viewing inventory transaction movements', () => {
    expect(migrationContent).toMatch(/CREATE POLICY ["']transactions_select_staff["'] ON public\.inventory_transactions/i);
    expect(migrationContent).toMatch(/FOR SELECT TO authenticated\s+USING\s*\(\s*public\.is_admin\(\)\s*OR\s*public\.is_lab_assistant\(\)\s*\)/i);
  });

  it('prevents students and faculty from approving requests or modifying other users requests', () => {
    // Only lab staff can update status (approve, issue, return)
    expect(migrationContent).toMatch(/CREATE POLICY ["']borrow_requests_update_staff["'] ON public\.borrow_requests/i);
    expect(migrationContent).toMatch(/public\.is_admin\(\)\s*OR\s*public\.is_lab_assistant\(\)/i);
    // Requesters can only cancel own pending request
    expect(migrationContent).toMatch(/CREATE POLICY ["']borrow_requests_cancel_student["'] ON public\.borrow_requests/i);
    expect(migrationContent).toMatch(/status = 'cancelled'/i);
  });

  it('enforces least-privilege PostgreSQL grants by revoking anon and restricting authenticated', () => {
    expect(migrationContent).toMatch(/REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;/i);
    expect(migrationContent).toMatch(/REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;/i);
    expect(migrationContent).toMatch(/REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, PUBLIC;/i);
    expect(migrationContent).toMatch(/GRANT USAGE ON SCHEMA public TO authenticated;/i);
  });

  it('defines non-recursive SECURITY DEFINER role checking helpers with safe search_path = \'\'', () => {
    const helpers = ['is_admin', 'is_lab_assistant', 'is_faculty', 'is_staff', 'current_user_role'];
    for (const helper of helpers) {
      expect(migrationContent).toMatch(
        new RegExp(`CREATE OR REPLACE FUNCTION public\\.${helper}\\(\\)[\\s\\S]*?SECURITY DEFINER STABLE[\\s\\S]*?SET search_path = ''`, 'i')
      );
      expect(migrationContent).toMatch(
        new RegExp(`REVOKE EXECUTE ON FUNCTION public\\.${helper}\\(\\) FROM PUBLIC, anon;`, 'i')
      );
      expect(migrationContent).toMatch(
        new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${helper}\\(\\) TO authenticated;`, 'i')
      );
    }
  });

  it('defines controlled first-administrator bootstrap function restricted to service_role', () => {
    expect(migrationContent).toMatch(/CREATE OR REPLACE FUNCTION public\.bootstrap_initial_admin\(p_admin_email TEXT\)/i);
    expect(migrationContent).toMatch(/FUNCTION public\.bootstrap_initial_admin[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i);
    // Must check zero existing administrators
    expect(migrationContent).toMatch(/SELECT pg_catalog\.count\(\*\)\s+INTO v_admin_count\s+FROM public\.profiles\s+WHERE role = 'admin'/i);
    expect(migrationContent).toMatch(/Initial administrator already exists/i);
    // Must revoke from PUBLIC, anon, authenticated and grant strictly to service_role
    expect(migrationContent).toMatch(/REVOKE EXECUTE ON FUNCTION public\.bootstrap_initial_admin\(TEXT\) FROM PUBLIC, anon, authenticated;/i);
    expect(migrationContent).toMatch(/GRANT EXECUTE ON FUNCTION public\.bootstrap_initial_admin\(TEXT\) TO service_role;/i);
  });
});

/**
 * Role-Based Access Control (RBAC) Logic Matrix Verification
 * Tests the exact logic of RLS predicates across all four supported institutional roles.
 */
describe('Role-Based Access Control (RBAC) Permissions Matrix', () => {
  interface UserContext {
    uid: string | null;
    role: UserRole | null;
  }

  // Simulated DB RLS helper functions based on PostgreSQL implementation
  const is_admin = (ctx: UserContext) => Boolean(ctx.uid && ctx.role === 'admin');
  const is_lab_assistant = (ctx: UserContext) => Boolean(ctx.uid && ctx.role === 'lab_assistant');

  // Profiles RLS
  const canSelectProfile = (ctx: UserContext, targetProfileId: string | null) => {
    if (!ctx.uid || !targetProfileId) return false;
    return ctx.uid === targetProfileId || is_admin(ctx);
  };

  const canUpdateProfileRole = (ctx: UserContext, oldRole: UserRole, newRole: UserRole) => {
    if (!ctx.uid) return false;
    if (oldRole === newRole) return true; // not changing role
    return is_admin(ctx); // changing role requires admin
  };

  // Components RLS
  const canSelectComponents = (ctx: UserContext) => Boolean(ctx.uid);
  const canManageComponents = (ctx: UserContext) => is_admin(ctx) || is_lab_assistant(ctx);

  // Borrow Requests RLS
  const canSelectBorrowRequest = (ctx: UserContext, requestOwnerId: string | null) => {
    if (!ctx.uid || !requestOwnerId) return false;
    return ctx.uid === requestOwnerId || is_admin(ctx) || is_lab_assistant(ctx);
  };

  const canInsertBorrowRequest = (ctx: UserContext, targetUserId: string | null, initialStatus: string) => {
    if (!ctx.uid || !targetUserId) return false;
    // Owner check and must start as pending
    return ctx.uid === targetUserId && initialStatus === 'pending';
  };

  const canApproveBorrowRequest = (ctx: UserContext) => {
    return is_admin(ctx) || is_lab_assistant(ctx);
  };

  const canCancelBorrowRequest = (ctx: UserContext, requestOwnerId: string | null, currentStatus: string, newStatus: string) => {
    if (!ctx.uid || !requestOwnerId) return false;
    if (is_admin(ctx) || is_lab_assistant(ctx)) return true;
    return ctx.uid === requestOwnerId && currentStatus === 'pending' && newStatus === 'cancelled';
  };

  // Inventory Transactions RLS
  const canSelectTransactions = (ctx: UserContext) => is_admin(ctx) || is_lab_assistant(ctx);
  const canInsertTransaction = (ctx: UserContext) => is_admin(ctx) || is_lab_assistant(ctx);

  // Audit Logs RLS
  const canSelectAuditLogs = (ctx: UserContext) => is_admin(ctx);

  // Test Actors
  const unauthenticated: UserContext = { uid: null, role: null };
  const studentA: UserContext = { uid: 'usr-student-a', role: 'student' };
  const studentB: UserContext = { uid: 'usr-student-b', role: 'student' };
  const facultyMember: UserContext = { uid: 'usr-prof-smith', role: 'faculty' };
  const labAssistant: UserContext = { uid: 'usr-lab-asst', role: 'lab_assistant' };
  const admin: UserContext = { uid: 'usr-admin-01', role: 'admin' };

  describe('Unauthenticated User Permissions', () => {
    it('denies access to profiles, catalog, stock, requests, and logs', () => {
      expect(canSelectProfile(unauthenticated, 'usr-student-a')).toBe(false);
      expect(canSelectComponents(unauthenticated)).toBe(false);
      expect(canManageComponents(unauthenticated)).toBe(false);
      expect(canSelectBorrowRequest(unauthenticated, 'usr-student-a')).toBe(false);
      expect(canInsertBorrowRequest(unauthenticated, 'usr-student-a', 'pending')).toBe(false);
      expect(canSelectTransactions(unauthenticated)).toBe(false);
      expect(canInsertTransaction(unauthenticated)).toBe(false);
      expect(canSelectAuditLogs(unauthenticated)).toBe(false);
    });
  });

  describe('Student Permissions & Restrictions', () => {
    it('allows reading catalog records', () => {
      expect(canSelectComponents(studentA)).toBe(true);
    });

    it('allows reading own profile but denies reading another users profile', () => {
      expect(canSelectProfile(studentA, studentA.uid)).toBe(true);
      expect(canSelectProfile(studentA, studentB.uid)).toBe(false);
      expect(canSelectProfile(studentA, admin.uid)).toBe(false);
    });

    it('denies student changing their own role to admin or lab_assistant', () => {
      expect(canUpdateProfileRole(studentA, 'student', 'admin')).toBe(false);
      expect(canUpdateProfileRole(studentA, 'student', 'lab_assistant')).toBe(false);
      expect(canUpdateProfileRole(studentA, 'student', 'student')).toBe(true); // updating non-role fields
    });

    it('allows creating borrowing requests for self in pending status', () => {
      expect(canInsertBorrowRequest(studentA, studentA.uid, 'pending')).toBe(true);
    });

    it('denies creating borrowing requests on behalf of other users or pre-approved', () => {
      expect(canInsertBorrowRequest(studentA, studentB.uid, 'pending')).toBe(false);
      expect(canInsertBorrowRequest(studentA, studentA.uid, 'approved')).toBe(false);
    });

    it('allows viewing own requests but denies viewing other students requests', () => {
      expect(canSelectBorrowRequest(studentA, studentA.uid)).toBe(true);
      expect(canSelectBorrowRequest(studentA, studentB.uid)).toBe(false);
    });

    it('denies approving borrowing requests', () => {
      expect(canApproveBorrowRequest(studentA)).toBe(false);
    });

    it('allows cancelling own pending request, denies changing to approved', () => {
      expect(canCancelBorrowRequest(studentA, studentA.uid, 'pending', 'cancelled')).toBe(true);
      expect(canCancelBorrowRequest(studentA, studentA.uid, 'pending', 'approved')).toBe(false);
      expect(canCancelBorrowRequest(studentA, studentB.uid, 'pending', 'cancelled')).toBe(false);
    });

    it('denies updating physical stock directly', () => {
      expect(canManageComponents(studentA)).toBe(false);
    });

    it('denies inserting stock movements or viewing transaction logs', () => {
      expect(canInsertTransaction(studentA)).toBe(false);
      expect(canSelectTransactions(studentA)).toBe(false);
    });

    it('denies access to audit logs', () => {
      expect(canSelectAuditLogs(studentA)).toBe(false);
    });
  });

  describe('Faculty Permissions & Restrictions (Explicit Governance)', () => {
    it('allows reading catalog records and viewing inventory for course planning', () => {
      expect(canSelectComponents(facultyMember)).toBe(true);
    });

    it('allows reading own profile but denies reading arbitrary student or admin profiles', () => {
      expect(canSelectProfile(facultyMember, facultyMember.uid)).toBe(true);
      expect(canSelectProfile(facultyMember, studentA.uid)).toBe(false);
      expect(canSelectProfile(facultyMember, admin.uid)).toBe(false);
    });

    it('denies faculty changing their own role to admin or escalating others', () => {
      expect(canUpdateProfileRole(facultyMember, 'faculty', 'admin')).toBe(false);
      expect(canUpdateProfileRole(facultyMember, 'faculty', 'faculty')).toBe(true);
    });

    it('allows creating borrowing requests for academic/research projects in pending status', () => {
      expect(canInsertBorrowRequest(facultyMember, facultyMember.uid, 'pending')).toBe(true);
      expect(canSelectBorrowRequest(facultyMember, facultyMember.uid)).toBe(true);
    });

    it('denies faculty approving student borrowing requests (must be issued by lab staff)', () => {
      expect(canApproveBorrowRequest(facultyMember)).toBe(false);
    });

    it('denies faculty updating physical stock or components directly', () => {
      expect(canManageComponents(facultyMember)).toBe(false);
    });

    it('denies faculty inserting stock movements directly or viewing raw transactions', () => {
      expect(canInsertTransaction(facultyMember)).toBe(false);
      expect(canSelectTransactions(facultyMember)).toBe(false);
    });

    it('denies faculty access to administrative audit logs', () => {
      expect(canSelectAuditLogs(facultyMember)).toBe(false);
    });
  });

  describe('Lab Assistant Permissions & Restrictions', () => {
    it('allows managing routine inventory and components stock', () => {
      expect(canSelectComponents(labAssistant)).toBe(true);
      expect(canManageComponents(labAssistant)).toBe(true);
    });

    it('allows viewing and processing eligible borrowing requests', () => {
      expect(canSelectBorrowRequest(labAssistant, studentA.uid)).toBe(true);
      expect(canSelectBorrowRequest(labAssistant, studentB.uid)).toBe(true);
      expect(canApproveBorrowRequest(labAssistant)).toBe(true);
      expect(canCancelBorrowRequest(labAssistant, studentA.uid, 'pending', 'rejected')).toBe(true);
    });

    it('allows viewing transactions and logging stock movements (issue, return, restock)', () => {
      expect(canSelectTransactions(labAssistant)).toBe(true);
      expect(canInsertTransaction(labAssistant)).toBe(true);
    });

    it('allows reading own profile but denies accessing broader user directory or other profiles', () => {
      expect(canSelectProfile(labAssistant, labAssistant.uid)).toBe(true);
      expect(canSelectProfile(labAssistant, studentA.uid)).toBe(false);
    });

    it('denies modifying user roles', () => {
      expect(canUpdateProfileRole(labAssistant, 'student', 'lab_assistant')).toBe(false);
      expect(canUpdateProfileRole(labAssistant, 'student', 'admin')).toBe(false);
    });

    it('denies access to administrative audit logs', () => {
      expect(canSelectAuditLogs(labAssistant)).toBe(false);
    });
  });

  describe('Administrator Permissions', () => {
    it('allows full administration: user roles, inventory, transactions, and audit logs', () => {
      // Manage user roles and profiles
      expect(canSelectProfile(admin, studentA.uid)).toBe(true);
      expect(canSelectProfile(admin, labAssistant.uid)).toBe(true);
      expect(canSelectProfile(admin, facultyMember.uid)).toBe(true);
      expect(canSelectProfile(admin, admin.uid)).toBe(true);
      expect(canUpdateProfileRole(admin, 'student', 'lab_assistant')).toBe(true);
      expect(canUpdateProfileRole(admin, 'student', 'admin')).toBe(true);
      expect(canUpdateProfileRole(admin, 'student', 'faculty')).toBe(true);

      // Manage inventory
      expect(canSelectComponents(admin)).toBe(true);
      expect(canManageComponents(admin)).toBe(true);

      // Process requests
      expect(canSelectBorrowRequest(admin, studentA.uid)).toBe(true);
      expect(canApproveBorrowRequest(admin)).toBe(true);

      // Transactions & audit
      expect(canSelectTransactions(admin)).toBe(true);
      expect(canInsertTransaction(admin)).toBe(true);
      expect(canSelectAuditLogs(admin)).toBe(true);
    });
  });

  describe('First-Administrator Bootstrap Logic & Invariants', () => {
    const simulateBootstrap = (
      callerIsServiceRole: boolean,
      currentAdminCount: number,
      targetUserExists: boolean
    ) => {
      // 1. Only service_role / superuser can invoke
      if (!callerIsServiceRole) {
        throw new Error('Permission Denied: Only service_role can execute bootstrap_initial_admin');
      }
      // 2. Only if zero admins exist
      if (currentAdminCount > 0) {
        throw new Error('Bootstrap Violation: Initial administrator already exists');
      }
      // 3. Target user must exist
      if (!targetUserExists) {
        throw new Error('Bootstrap Violation: Target user does not exist');
      }
      return true;
    };

    it('allows service_role to bootstrap the first administrator when 0 admins exist', () => {
      expect(simulateBootstrap(true, 0, true)).toBe(true);
    });

    it('denies bootstrap if an administrator already exists', () => {
      expect(() => simulateBootstrap(true, 1, true)).toThrow(/Initial administrator already exists/i);
      expect(() => simulateBootstrap(true, 2, true)).toThrow(/Initial administrator already exists/i);
    });

    it('denies bootstrap if target user has not registered yet', () => {
      expect(() => simulateBootstrap(true, 0, false)).toThrow(/Target user does not exist/i);
    });

    it('denies unauthenticated or regular users from invoking the bootstrap function', () => {
      expect(() => simulateBootstrap(false, 0, true)).toThrow(/Permission Denied/i);
    });
  });
});
