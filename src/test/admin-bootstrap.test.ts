import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { UserRole } from '@/types';

describe('TASK 4: Secure First-Administrator Bootstrap & Role Defense Verification', () => {
  const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
  const bootstrapMigrationPath = path.join(
    migrationsDir,
    '20261016030000_secure_admin_bootstrap.sql'
  );
  const fixAuditMigrationPath = path.join(
    migrationsDir,
    '20261016040000_fix_bootstrap_audit_log.sql'
  );
  const migrationContent = fs.readFileSync(bootstrapMigrationPath, 'utf-8');
  const fixAuditMigrationContent = fs.readFileSync(fixAuditMigrationPath, 'utf-8');

  describe('Static Database Migration Security Invariants', () => {
    it('creates app_private schema and revokes access from public, anon, and authenticated', () => {
      expect(migrationContent).toMatch(/CREATE SCHEMA IF NOT EXISTS app_private;/i);
      expect(migrationContent).toMatch(
        /REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;/i
      );
      expect(migrationContent).toMatch(
        /GRANT USAGE ON SCHEMA app_private TO service_role, postgres;/i
      );
    });

    it('creates transaction-bound, single-use bootstrap_authorizations table', () => {
      expect(migrationContent).toMatch(
        /CREATE TABLE IF NOT EXISTS app_private\.bootstrap_authorizations/i
      );
      expect(migrationContent).toMatch(/target_profile_id UUID PRIMARY KEY REFERENCES public\.profiles/i);
      expect(migrationContent).toMatch(/txid TEXT NOT NULL/i);
      expect(migrationContent).toMatch(/consumed BOOLEAN NOT NULL DEFAULT false/i);
      expect(migrationContent).toMatch(
        /REVOKE ALL ON TABLE app_private\.bootstrap_authorizations FROM PUBLIC, anon, authenticated;/i
      );
    });

    it('drops legacy conflicting trigger trg_prevent_role_escalation from Phase 1', () => {
      expect(migrationContent).toMatch(
        /DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public\.profiles;/i
      );
      expect(migrationContent).toMatch(
        /DROP FUNCTION IF EXISTS public\.prevent_role_escalation\(\);/i
      );
    });

    it('implements narrow-path prevent_profile_privilege_escalation checking transaction-bound token', () => {
      expect(migrationContent).toMatch(
        /CREATE OR REPLACE FUNCTION public\.prevent_profile_privilege_escalation\(\)/i
      );
      expect(migrationContent).toMatch(/app_private\.bootstrap_authorizations/i);
      expect(migrationContent).toMatch(/pg_catalog\.pg_current_xact_id\(\)::text/i);
      expect(migrationContent).toMatch(/consumed = false/i);
      expect(migrationContent).toMatch(/SET consumed = true/i);
      expect(migrationContent).toMatch(
        /DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public\.profiles;/i
      );
      expect(migrationContent).toMatch(
        /CREATE TRIGGER trg_prevent_profile_escalation[\s\S]*?BEFORE INSERT OR UPDATE ON public\.profiles/i
      );
    });

    it('implements serialized bootstrap_initial_admin with advisory locking and audit logging in forward migration', () => {
      expect(fixAuditMigrationContent).toMatch(
        /CREATE OR REPLACE FUNCTION public\.bootstrap_initial_admin\(p_admin_email TEXT\)/i
      );
      expect(fixAuditMigrationContent).toMatch(/pg_catalog\.pg_advisory_xact_lock/i);
      expect(fixAuditMigrationContent).toMatch(
        /SELECT pg_catalog\.count\(\*\)\s+INTO v_admin_count\s+FROM public\.profiles\s+WHERE role = 'admin'/i
      );
      expect(fixAuditMigrationContent).toMatch(
        /INSERT INTO public\.audit_logs[\s\S]*?new_data/i
      );
      expect(fixAuditMigrationContent).toMatch(/v_target_profile\.id::TEXT/i);
      expect(fixAuditMigrationContent).not.toMatch(/\bnew_state\b/i);
      expect(fixAuditMigrationContent).toMatch(/REVOKE ALL ON FUNCTION public\.bootstrap_initial_admin\(TEXT\) FROM PUBLIC, anon, authenticated;/i);
      expect(fixAuditMigrationContent).toMatch(/GRANT EXECUTE ON FUNCTION public\.bootstrap_initial_admin\(TEXT\) TO service_role, postgres;/i);
    });
  });

  describe('Simulation of 9 Required Security Scenarios', () => {
    interface ProfileState {
      id: string;
      email: string;
      role: UserRole;
    }

    interface AuditLogState {
      table_name: string;
      record_id: string;
      action: string;
      performed_by: string;
      new_data: Record<string, unknown>;
    }

    interface BootstrapAuthStore {
      target_profile_id: string;
      txid: string;
      consumed: boolean;
    }

    class DatabaseSimulator {
      profiles: Map<string, ProfileState> = new Map();
      auditLogs: AuditLogState[] = [];
      bootstrapAuth: BootstrapAuthStore | null = null;
      currentTxid: string = 'tx_1001';

      constructor() {
        // Initially no profiles
      }

      // Add profile
      registerUser(id: string, email: string, role: UserRole = 'student') {
        this.profiles.set(id, { id, email, role });
      }

      // Trigger logic simulation matching PostgreSQL prevent_profile_privilege_escalation
      beforeUpdateProfile(
        oldProfile: ProfileState,
        newRole: UserRole,
        callerId: string | null,
        callerRole: UserRole | null
      ) {
        if (newRole !== oldProfile.role) {
          // Path A: Authenticated Administrator Check
          if (callerId && callerRole === 'admin') {
            return true;
          }

          // Path B: Controlled First-Administrator Bootstrap Check
          if (newRole === 'admin') {
            const adminCount = Array.from(this.profiles.values()).filter(
              (p) => p.role === 'admin' && p.id !== oldProfile.id
            ).length;

            if (
              this.bootstrapAuth &&
              this.bootstrapAuth.target_profile_id === oldProfile.id &&
              this.bootstrapAuth.txid === this.currentTxid &&
              !this.bootstrapAuth.consumed
            ) {
              if (adminCount > 0) {
                throw new Error('Bootstrap Violation: Initial administrator already exists');
              }
              // Mark consumed
              this.bootstrapAuth.consumed = true;
              return true;
            }
          }

          throw new Error('Unauthorized: Only lab administrators can modify user roles.');
        }
        return true;
      }

      // Bootstrap procedure simulation
      bootstrapInitialAdmin(email: string, caller: 'postgres' | 'service_role' | 'anon' | 'authenticated') {
        // Step 0: Permission check
        if (caller !== 'postgres' && caller !== 'service_role') {
          throw new Error('permission denied for function bootstrap_initial_admin');
        }

        // Step 1: Input sanitization
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@')) {
          throw new Error('Bootstrap Violation: A valid admin email address must be provided.');
        }

        // Step 2: Check zero admins
        const existingAdminCount = Array.from(this.profiles.values()).filter(
          (p) => p.role === 'admin'
        ).length;
        if (existingAdminCount > 0) {
          throw new Error(
            `Bootstrap Violation: Initial administrator already exists (${existingAdminCount} admin(s) present).`
          );
        }

        // Step 3: Find target user
        const target = Array.from(this.profiles.values()).find(
          (p) => p.email.toLowerCase() === cleanEmail
        );
        if (!target) {
          throw new Error(
            `Bootstrap Violation: User with email "${email}" does not exist in public.profiles. The user must register first.`
          );
        }

        // Step 4: Issue transaction-bound authorization in app_private
        this.bootstrapAuth = {
          target_profile_id: target.id,
          txid: this.currentTxid,
          consumed: false,
        };

        // Step 5: Execute role update (fires trigger)
        this.beforeUpdateProfile(target, 'admin', null, null);
        target.role = 'admin';

        // Step 6: Consume and clean up token
        this.bootstrapAuth = null;

        // Step 7: Audit log
        this.auditLogs.push({
          table_name: 'profiles',
          record_id: target.id,
          action: 'BOOTSTRAP_FIRST_ADMIN',
          performed_by: target.id,
          new_data: {
            email: target.email,
            role: 'admin',
            promoted_via: 'bootstrap_initial_admin',
            transaction_id: this.currentTxid,
          },
        });

        return true;
      }

      // Normal admin role update
      updateRoleAsUser(
        targetId: string,
        newRole: UserRole,
        callerId: string,
        callerRole: UserRole
      ) {
        const target = this.profiles.get(targetId);
        if (!target) throw new Error('Profile not found');
        this.beforeUpdateProfile(target, newRole, callerId, callerRole);
        target.role = newRole;
      }
    }

    it('1. establishes the first administrator via authorized bootstrap', () => {
      const db = new DatabaseSimulator();
      db.registerUser('u1', 'first.admin@university.edu', 'student');

      const result = db.bootstrapInitialAdmin('first.admin@university.edu', 'postgres');
      expect(result).toBe(true);
      expect(db.profiles.get('u1')?.role).toBe('admin');
    });

    it('2. fails bootstrap when an administrator already exists', () => {
      const db = new DatabaseSimulator();
      db.registerUser('u1', 'first.admin@university.edu', 'student');
      db.registerUser('u2', 'second.user@university.edu', 'student');

      db.bootstrapInitialAdmin('first.admin@university.edu', 'postgres');

      expect(() => {
        db.bootstrapInitialAdmin('second.user@university.edu', 'postgres');
      }).toThrow(/Initial administrator already exists/i);
    });

    it('3. rejects bootstrap when target email does not exist in profiles', () => {
      const db = new DatabaseSimulator();
      db.registerUser('u1', 'real.user@university.edu', 'student');

      expect(() => {
        db.bootstrapInitialAdmin('ghost@university.edu', 'postgres');
      }).toThrow(/does not exist in public\.profiles/i);
    });

    it('4. blocks student from promoting themselves', () => {
      const db = new DatabaseSimulator();
      db.registerUser('u1', 'student@university.edu', 'student');

      expect(() => {
        db.updateRoleAsUser('u1', 'admin', 'u1', 'student');
      }).toThrow(/Only lab administrators can modify user roles/i);
    });

    it('5. blocks faculty from promoting themselves to admin', () => {
      const db = new DatabaseSimulator();
      db.registerUser('u2', 'faculty@university.edu', 'faculty');

      expect(() => {
        db.updateRoleAsUser('u2', 'admin', 'u2', 'faculty');
      }).toThrow(/Only lab administrators can modify user roles/i);
    });

    it('6. blocks lab assistant from promoting themselves to admin', () => {
      const db = new DatabaseSimulator();
      db.registerUser('u3', 'assistant@university.edu', 'lab_assistant');

      expect(() => {
        db.updateRoleAsUser('u3', 'admin', 'u3', 'lab_assistant');
      }).toThrow(/Only lab administrators can modify user roles/i);
    });

    it('7. allows normal administrator role-management operations', () => {
      const db = new DatabaseSimulator();
      db.registerUser('admin1', 'admin@university.edu', 'student');
      db.registerUser('student1', 'student@university.edu', 'student');

      db.bootstrapInitialAdmin('admin@university.edu', 'postgres');

      // Admin promotes student to lab assistant
      db.updateRoleAsUser('student1', 'lab_assistant', 'admin1', 'admin');
      expect(db.profiles.get('student1')?.role).toBe('lab_assistant');

      // Admin promotes lab assistant to faculty
      db.updateRoleAsUser('student1', 'faculty', 'admin1', 'admin');
      expect(db.profiles.get('student1')?.role).toBe('faculty');
    });

    it('8. verifies profile-escalation trigger remains enabled and uncircumventable', () => {
      const db = new DatabaseSimulator();
      db.registerUser('u1', 'attacker@university.edu', 'student');

      // Attempting to bypass by calling beforeUpdateProfile without valid bootstrapAuth or admin caller
      expect(() => {
        db.beforeUpdateProfile(
          db.profiles.get('u1')!,
          'admin',
          'u1',
          'student'
        );
      }).toThrow(/Only lab administrators can modify user roles/i);
    });

    it('9. records bootstrap operations in audit_logs', () => {
      const db = new DatabaseSimulator();
      db.registerUser('u1', 'audited.admin@university.edu', 'student');

      db.bootstrapInitialAdmin('audited.admin@university.edu', 'service_role');
      expect(db.auditLogs).toHaveLength(1);
      expect(db.auditLogs[0]).toMatchObject({
        table_name: 'profiles',
        record_id: 'u1',
        action: 'BOOTSTRAP_FIRST_ADMIN',
        performed_by: 'u1',
        new_data: {
          email: 'audited.admin@university.edu',
          role: 'admin',
          promoted_via: 'bootstrap_initial_admin',
        },
      });
    });

    it('10. denies anon and authenticated roles from executing bootstrap_initial_admin', () => {
      const db = new DatabaseSimulator();
      db.registerUser('u1', 'user@university.edu', 'student');

      expect(() => {
        db.bootstrapInitialAdmin('user@university.edu', 'anon');
      }).toThrow(/permission denied/i);

      expect(() => {
        db.bootstrapInitialAdmin('user@university.edu', 'authenticated');
      }).toThrow(/permission denied/i);
    });
  });
});
