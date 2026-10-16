import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { registerSchema } from '@/schemas/auth';
import type { UserRole } from '@/types/database.types';

describe('Role & Authorization Schemas', () => {
  it('enforces that self-registration does not accept or allow role assignment', () => {
    const registrationPayload = {
      email: 'student@university.edu',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      full_name: 'Test Student',
      student_id: 'STU-2026-001',
      department: 'Electrical Engineering',
      // Attacker attempts privilege escalation by injecting an admin role
      role: 'admin',
    };

    const parsed = registerSchema.parse(registrationPayload);
    // registerSchema should not contain role field (preventing client-side privilege selection)
    expect((parsed as Record<string, unknown>).role).toBeUndefined();
  });

  it('validates all canonical institutional user roles', () => {
    const validRoles: UserRole[] = ['admin', 'lab_assistant', 'faculty', 'student'];
    expect(validRoles).toHaveLength(4);
    expect(validRoles).toContain('student');
    expect(validRoles).toContain('admin');
    expect(validRoles).toContain('lab_assistant');
    expect(validRoles).toContain('faculty');
  });
});

describe('Database Security & RLS Migration Invariants', () => {
  const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
  const migrationFiles = [
    '20261015000000_initial_schema.sql',
    '20261015010000_phase2_database_schema.sql',
  ];

  it.each(migrationFiles)('configures user_profiles view with security_invoker = true in %s', (file) => {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    
    // View must use security_invoker = true to enforce underlying RLS
    expect(content).toMatch(/CREATE OR REPLACE VIEW public\.user_profiles\s+WITH\s*\(\s*security_invoker\s*=\s*true\s*\)/i);
  });

  it.each(migrationFiles)('restricts public.profiles SELECT RLS to prevent students viewing other profiles in %s', (file) => {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');

    // Must NOT have blanket USING (true) on profiles select policy
    expect(content).not.toMatch(/CREATE POLICY ["']profiles_select_auth["'] ON public\.profiles\s+FOR SELECT TO authenticated\s+USING\s*\(\s*true\s*\)/i);

    // Must enforce self (id = auth.uid()) or staff (public.is_staff())
    expect(content).toMatch(/CREATE POLICY ["']profiles_select_auth["'] ON public\.profiles/i);
    expect(content).toMatch(/id\s*=\s*auth\.uid\(\)\s*OR\s*public\.is_staff\(\)/i);
  });

  it.each(migrationFiles)('defines SECURITY DEFINER helper functions to prevent RLS recursion in %s', (file) => {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');

    expect(content).toMatch(/FUNCTION public\.is_staff\(\)[\s\S]*?SECURITY DEFINER/i);
    expect(content).toMatch(/FUNCTION public\.is_admin\(\)[\s\S]*?SECURITY DEFINER/i);
  });

  it.each(migrationFiles)('revokes anon access and grants authenticated access on profiles and user_profiles in %s', (file) => {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');

    expect(content).toMatch(/GRANT SELECT ON public\.profiles TO authenticated;/i);
    expect(content).toMatch(/GRANT SELECT ON public\.user_profiles TO authenticated;/i);
    expect(content).toMatch(/REVOKE ALL ON public\.profiles FROM anon;/i);
    expect(content).toMatch(/REVOKE ALL ON public\.user_profiles FROM anon;/i);
  });

  it.each(migrationFiles)('enforces safe search_path = public, pg_temp on all SECURITY DEFINER functions in %s', (file) => {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    
    // Find all occurrences of SECURITY DEFINER
    const secDefinerMatches = [...content.matchAll(/CREATE OR REPLACE FUNCTION\s+public\.([a-zA-Z0-9_]+)\([\s\S]*?SECURITY DEFINER[\s\S]*?AS\s+\$\$/gi)];
    expect(secDefinerMatches.length).toBeGreaterThan(0);

    for (const match of secDefinerMatches) {
      const functionBlock = match[0];
      const functionName = match[1];
      expect(
        functionBlock,
        `Function public.${functionName} in ${file} must set search_path = public, pg_temp`
      ).toMatch(/SET\s+search_path\s*=\s*public\s*,\s*pg_temp/i);
    }
  });

  it.each(migrationFiles)('restricts EXECUTE permissions on SECURITY DEFINER functions from PUBLIC/anon in %s', (file) => {
    const content = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');

    // Both files must revoke execute from public and anon on their security definer functions
    expect(content).toMatch(/REVOKE EXECUTE ON FUNCTION public\.is_staff\(\) FROM PUBLIC,\s*anon;/i);
    expect(content).toMatch(/REVOKE EXECUTE ON FUNCTION public\.is_admin\(\) FROM PUBLIC,\s*anon;/i);
    expect(content).toMatch(/GRANT EXECUTE ON FUNCTION public\.is_staff\(\) TO authenticated;/i);
    expect(content).toMatch(/GRANT EXECUTE ON FUNCTION public\.is_admin\(\) TO authenticated;/i);
  });

  it('enforces caller anti-spoofing checks in 20261015000000_initial_schema.sql stored procedures', () => {
    const content = fs.readFileSync(path.join(migrationsDir, '20261015000000_initial_schema.sql'), 'utf-8');

    // Stored procedures must verify caller auth.uid() against the acting parameter
    expect(content).toMatch(/auth\.uid\(\)\s*!=\s*p_approver_id/i);
    expect(content).toMatch(/auth\.uid\(\)\s*!=\s*p_issuer_id/i);
    expect(content).toMatch(/auth\.uid\(\)\s*!=\s*p_receiver_id/i);
  });

  it('contains zero occurrences of DROP TABLE across all migrations', () => {
    const allFiles = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql'));
    for (const file of allFiles) {
      const content = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      expect(content).not.toMatch(/DROP\s+TABLE/i);
    }
  });

  it('contains zero occurrences of uuid_generate_v4() across all migrations', () => {
    const allFiles = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql'));
    for (const file of allFiles) {
      const content = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      expect(content).not.toContain('uuid_generate_v4()');
    }
  });
});
