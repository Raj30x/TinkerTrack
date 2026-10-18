-- =====================================================================================
-- TinkerTrack Database Migration: Secure Controlled First-Administrator Bootstrap
-- Migration Version: 20261016030000
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description:
--   1. Creates private schema `app_private` unexposed to PostgREST APIs.
--   2. Establishes transaction-bound authorization tracking for first-admin bootstrap.
--   3. Reconciles legacy triggers by dropping `trg_prevent_role_escalation`.
--   4. Enhances `prevent_profile_privilege_escalation()` with a narrowly scoped,
--      transaction-bound bootstrap authorization path strictly requiring zero existing admins.
--   5. Updates `bootstrap_initial_admin()` with advisory concurrency locking,
--      atomic authorization issuing, and immutable audit logging.
--   6. Enforces least-privilege execution permissions (service_role and postgres only).
-- =====================================================================================

-- =====================================================================================
-- 1. PRIVATE SCHEMA & TRANSACTION-BOUND AUTHORIZATION STORE
-- =====================================================================================

CREATE SCHEMA IF NOT EXISTS app_private;

-- Revoke all access from client-facing roles (PostgREST does not expose app_private)
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA app_private TO service_role, postgres;

CREATE TABLE IF NOT EXISTS app_private.bootstrap_authorizations (
    target_profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    txid TEXT NOT NULL,
    consumed BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

REVOKE ALL ON TABLE app_private.bootstrap_authorizations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE app_private.bootstrap_authorizations TO service_role, postgres;

-- =====================================================================================
-- 2. RECONCILE LEGACY TRIGGER ON PUBLIC.PROFILES
-- =====================================================================================
-- Phase 1 introduced `trg_prevent_role_escalation` which unconditionally blocked role
-- updates when no admin existed in public.profiles. Phase 3 introduced
-- `trg_prevent_profile_escalation` without dropping the Phase 1 trigger.
-- We drop the legacy trigger to unify role-escalation defense in one robust trigger.

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
DROP FUNCTION IF EXISTS public.prevent_role_escalation();

-- =====================================================================================
-- 3. NARROW-PATH PRIVILEGE ESCALATION TRIGGER FUNCTION
-- =====================================================================================

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_is_authorized_bootstrap BOOLEAN := false;
    v_existing_admin_count INT;
BEGIN
    -- Check on INSERT: Direct insert from non-admin authenticated users cannot set privileged roles
    IF TG_OP = 'INSERT' AND NEW.role != 'student'::public.user_role THEN
        IF auth.uid() IS NOT NULL THEN
            IF NOT public.is_admin() THEN
                -- Force role to student for self-registration or non-admin inserts
                NEW.role := 'student'::public.user_role;
            END IF;
        ELSE
            -- System / trigger context without authenticated user defaults to student
            NEW.role := 'student'::public.user_role;
        END IF;
    END IF;

    -- Check on UPDATE: If role is being changed
    IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
        -- Path A: Standard authenticated Administrator check
        IF auth.uid() IS NOT NULL AND public.is_admin() THEN
            -- Authorized by an existing authenticated administrator
            RETURN NEW;
        END IF;

        -- Path B: Controlled First-Administrator Bootstrap Check
        -- Strictly allowed only when:
        --   1. Target role is 'admin'
        --   2. A valid, unconsumed authorization exists in app_private bound to this EXACT profile and this EXACT transaction
        --   3. Zero administrators exist in the database (strict one-time bootstrap invariant)
        IF NEW.role = 'admin'::public.user_role THEN
            SELECT EXISTS (
                SELECT 1
                FROM app_private.bootstrap_authorizations
                WHERE target_profile_id = NEW.id
                  AND txid = pg_catalog.pg_current_xact_id()::text
                  AND consumed = false
            ) INTO v_is_authorized_bootstrap;

            IF v_is_authorized_bootstrap THEN
                -- Verify the zero-administrator invariant: NO other admin can exist
                SELECT pg_catalog.count(*) INTO v_existing_admin_count
                FROM public.profiles
                WHERE role = 'admin'::public.user_role
                  AND id != NEW.id;

                IF v_existing_admin_count > 0 THEN
                    RAISE EXCEPTION 'Bootstrap Violation: Initial administrator already exists (% admin(s) present).', v_existing_admin_count;
                END IF;

                -- Atomically consume the authorization token so it cannot be reused
                UPDATE app_private.bootstrap_authorizations
                SET consumed = true
                WHERE target_profile_id = NEW.id
                  AND txid = pg_catalog.pg_current_xact_id()::text
                  AND consumed = false;

                -- One-time bootstrap authorized and verified
                RETURN NEW;
            END IF;
        END IF;

        -- If neither Path A nor Path B is satisfied, deny role modification
        RAISE EXCEPTION 'Unauthorized: Only lab administrators can modify user roles.';
    END IF;

    RETURN NEW;
END;
$$;

ALTER FUNCTION public.prevent_profile_privilege_escalation() OWNER TO postgres;

-- Reattach trigger cleanly
DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_escalation
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- =====================================================================================
-- 4. CONTROLLED FIRST-ADMINISTRATOR BOOTSTRAP PROCEDURE
-- =====================================================================================

DROP FUNCTION IF EXISTS public.bootstrap_initial_admin(TEXT);

CREATE OR REPLACE FUNCTION public.bootstrap_initial_admin(p_admin_email TEXT)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_clean_email TEXT;
    v_admin_count INT;
    v_target_profile RECORD;
    v_current_txid TEXT;
BEGIN
    -- 1. Input sanitization
    v_clean_email := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_admin_email, '')));
    IF v_clean_email = '' OR pg_catalog.strpos(v_clean_email, '@') = 0 THEN
        RAISE EXCEPTION 'Bootstrap Violation: A valid admin email address must be provided.';
    END IF;

    -- 2. Concurrency control: Serialize bootstrap attempts using transaction-level advisory lock
    PERFORM pg_catalog.pg_advisory_xact_lock(hashtext('tinkertrack_admin_bootstrap'));

    -- 3. Strict zero-administrator invariant: verify NO administrator currently exists
    SELECT pg_catalog.count(*) INTO v_admin_count
    FROM public.profiles
    WHERE role = 'admin'::public.user_role;

    IF v_admin_count > 0 THEN
        RAISE EXCEPTION 'Bootstrap Violation: Initial administrator already exists (% admin(s) present). New administrators must be promoted by an existing administrator.', v_admin_count;
    END IF;

    -- 4. Verify target user exists in public.profiles and lock their row
    SELECT * INTO v_target_profile
    FROM public.profiles
    WHERE pg_catalog.lower(email) = v_clean_email
    FOR UPDATE;

    IF v_target_profile.id IS NULL THEN
        RAISE EXCEPTION 'Bootstrap Violation: User with email "%" does not exist in public.profiles. The user must register first.', p_admin_email;
    END IF;

    -- 5. Capture current transaction identifier
    v_current_txid := pg_catalog.pg_current_xact_id()::text;

    -- 6. Issue one-time, transaction-bound bootstrap authorization in private schema
    INSERT INTO app_private.bootstrap_authorizations (
        target_profile_id,
        txid,
        consumed
    ) VALUES (
        v_target_profile.id,
        v_current_txid,
        false
    )
    ON CONFLICT (target_profile_id) DO UPDATE SET
        txid = EXCLUDED.txid,
        consumed = false,
        created_at = pg_catalog.timezone('utc', pg_catalog.now());

    -- 7. Execute the role elevation (trigger will verify and consume the token)
    UPDATE public.profiles
    SET
        role = 'admin'::public.user_role,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
    WHERE id = v_target_profile.id;

    -- 8. Clean up consumed authorization record
    DELETE FROM app_private.bootstrap_authorizations
    WHERE target_profile_id = v_target_profile.id;

    -- 9. Insert immutable audit log entry
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'audit_logs') THEN
        INSERT INTO public.audit_logs (
            table_name,
            record_id,
            action,
            performed_by,
            new_state
        ) VALUES (
            'profiles',
            v_target_profile.id,
            'BOOTSTRAP_FIRST_ADMIN',
            v_target_profile.id,
            pg_catalog.jsonb_build_object(
                'email', v_target_profile.email,
                'full_name', v_target_profile.full_name,
                'role', 'admin',
                'promoted_via', 'bootstrap_initial_admin',
                'transaction_id', v_current_txid,
                'timestamp', pg_catalog.timezone('utc', pg_catalog.now())
            )
        );
    END IF;

    RETURN true;
END;
$$;

ALTER FUNCTION public.bootstrap_initial_admin(TEXT) OWNER TO postgres;

-- =====================================================================================
-- 5. ACCESS RESTRICTIONS ON BOOTSTRAP PROCEDURES
-- =====================================================================================

-- Strictly revoke execution from PUBLIC, anon, and authenticated
REVOKE ALL ON FUNCTION public.bootstrap_initial_admin(TEXT) FROM PUBLIC, anon, authenticated;

-- Grant execution only to service_role and postgres (trusted administrators)
GRANT EXECUTE ON FUNCTION public.bootstrap_initial_admin(TEXT) TO service_role, postgres;

-- Ensure trigger function execution permissions
REVOKE ALL ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() TO authenticated, service_role, postgres;
