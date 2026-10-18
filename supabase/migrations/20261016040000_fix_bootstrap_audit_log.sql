-- =====================================================================================
-- Migration: 20261016040000_fix_bootstrap_audit_log.sql
-- Description: Correct audit_logs column reference in public.bootstrap_initial_admin(text)
-- Fixes schema mismatch: targets public.audit_logs.new_data and explicitly casts record_id to TEXT.
-- =====================================================================================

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

    -- 9. Insert immutable audit log entry using verified deployed schema (new_data, record_id::TEXT)
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'audit_logs') THEN
        INSERT INTO public.audit_logs (
            table_name,
            record_id,
            action,
            performed_by,
            new_data
        ) VALUES (
            'profiles',
            v_target_profile.id::TEXT,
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

-- Preserve function ownership
ALTER FUNCTION public.bootstrap_initial_admin(TEXT) OWNER TO postgres;

-- Strictly revoke execution from PUBLIC, anon, and authenticated
REVOKE ALL ON FUNCTION public.bootstrap_initial_admin(TEXT) FROM PUBLIC, anon, authenticated;

-- Grant execution only to service_role and postgres (trusted administrators)
GRANT EXECUTE ON FUNCTION public.bootstrap_initial_admin(TEXT) TO service_role, postgres;
