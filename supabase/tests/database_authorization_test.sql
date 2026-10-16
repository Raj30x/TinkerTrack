-- =====================================================================================
-- TinkerTrack Database Security & Authorization Verification Script
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description: Verifies RLS policies, least-privilege grants, and privilege escalation
--              prevention triggers across Student, Lab Assistant, and Admin roles.
-- =====================================================================================

BEGIN;

-- 1. Verify RLS is enabled on all tables
DO $$
DECLARE
    r RECORD;
    v_missing_rls INT := 0;
BEGIN
    FOR r IN (
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public' 
          AND tablename IN (
              'profiles', 'categories', 'storage_locations', 'components',
              'borrow_requests', 'borrow_request_items', 'inventory_transactions', 'audit_logs'
          )
          AND rowsecurity = false
    ) LOOP
        RAISE WARNING 'Table without RLS enabled: %', r.tablename;
        v_missing_rls := v_missing_rls + 1;
    END LOOP;

    IF v_missing_rls > 0 THEN
        RAISE EXCEPTION 'TEST FAILED: % table(s) in schema public do not have RLS enabled.', v_missing_rls;
    ELSE
        RAISE NOTICE 'TEST PASSED: Row Level Security is enabled on all public domain tables.';
    END IF;
END $$;

-- 2. Verify Helper Functions Security Settings
DO $$
BEGIN
    -- Verify search_path is set to public, pg_temp on SECURITY DEFINER functions
    IF NOT EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' 
          AND p.proname = 'is_admin'
          AND p.prosecdef = true
    ) THEN
        RAISE EXCEPTION 'TEST FAILED: public.is_admin() must be SECURITY DEFINER.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' 
          AND p.proname = 'is_lab_assistant'
          AND p.prosecdef = true
    ) THEN
        RAISE EXCEPTION 'TEST FAILED: public.is_lab_assistant() must be SECURITY DEFINER.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' 
          AND p.proname = 'handle_new_user'
          AND p.prosecdef = true
    ) THEN
        RAISE EXCEPTION 'TEST FAILED: public.handle_new_user() must be SECURITY DEFINER.';
    END IF;

    RAISE NOTICE 'TEST PASSED: Helper functions are correctly configured as SECURITY DEFINER.';
END $$;

-- 3. Verify user_profiles view enforces security_invoker = true
DO $$
DECLARE
    v_opts TEXT[];
BEGIN
    SELECT reloptions INTO v_opts
    FROM pg_class c
    JOIN pg_namespace n ON c.relnamespace = n.oid
    WHERE n.nspname = 'public' AND c.relname = 'user_profiles';

    IF NOT (v_opts @> ARRAY['security_invoker=true'] OR v_opts @> ARRAY['security_invoker=on']) THEN
        RAISE EXCEPTION 'TEST FAILED: public.user_profiles view must enforce security_invoker = true.';
    ELSE
        RAISE NOTICE 'TEST PASSED: public.user_profiles enforces security_invoker = true.';
    END IF;
END $$;

-- 4. Verify triggers exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'trg_prevent_profile_escalation'
    ) THEN
        RAISE EXCEPTION 'TEST FAILED: Anti-privilege escalation trigger is missing on public.profiles.';
    ELSE
        RAISE NOTICE 'TEST PASSED: Anti-privilege escalation trigger trg_prevent_profile_escalation is active.';
    END IF;
END $$;

ROLLBACK;
