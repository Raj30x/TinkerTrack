-- =====================================================================================
-- TinkerTrack Database Verification: Secure First-Administrator Bootstrap Test
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description: Exercises the bootstrap authorization mechanism, role-escalation defense,
--              and audit logging inside an isolated, rolled-back transaction.
-- =====================================================================================

BEGIN;

DO $$
DECLARE
    v_stu_id UUID := gen_random_uuid();
    v_fac_id UUID := gen_random_uuid();
    v_lab_id UUID := gen_random_uuid();
    v_audit_count INT;
    v_bootstrap_res BOOLEAN;
BEGIN
    -- Registration creates the corresponding profiles through the normal trigger.
    INSERT INTO auth.users (id, email) VALUES
        (v_stu_id, 'first.admin.test@university.edu'),
        (v_fac_id, 'faculty.test@university.edu'),
        (v_lab_id, 'assistant.test@university.edu');

    -- TEST 3: Nonexistent email is rejected
    BEGIN
        PERFORM public.bootstrap_initial_admin('nonexistent@university.edu');
        RAISE EXCEPTION 'TEST 3 FAILED: Nonexistent email should have been rejected.';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%does not exist in public.profiles%' THEN
            RAISE EXCEPTION 'TEST 3 FAILED with unexpected error: %', SQLERRM;
        END IF;
        RAISE NOTICE 'TEST 3 PASSED: Nonexistent email rejected correctly.';
    END;

    PERFORM set_config('request.jwt.claim.sub', v_stu_id::text, true);
    -- TEST 4: Student self-promotion rejected by trigger
    BEGIN
        UPDATE public.profiles SET role = 'admin' WHERE id = v_stu_id;
        RAISE EXCEPTION 'TEST 4 FAILED: Student self-promotion should have been blocked.';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%Only lab administrators can modify user roles%' THEN
            RAISE EXCEPTION 'TEST 4 FAILED with unexpected error: %', SQLERRM;
        END IF;
        RAISE NOTICE 'TEST 4 PASSED: Student self-promotion blocked by trigger.';
    END;

    -- TEST 1: Authorized bootstrap establishes the first administrator
    v_bootstrap_res := public.bootstrap_initial_admin('first.admin.test@university.edu');
    IF NOT v_bootstrap_res THEN
        RAISE EXCEPTION 'TEST 1 FAILED: bootstrap_initial_admin returned false.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_stu_id AND role = 'admin') THEN
        RAISE EXCEPTION 'TEST 1 FAILED: Target profile was not upgraded to admin.';
    END IF;
    RAISE NOTICE 'TEST 1 PASSED: Authorized bootstrap established initial administrator.';

    UPDATE public.profiles SET role = 'faculty' WHERE id = v_fac_id;
    UPDATE public.profiles SET role = 'lab_assistant' WHERE id = v_lab_id;
    PERFORM set_config('request.jwt.claim.sub', v_fac_id::text, true);
    -- TEST 5: Faculty promotion without admin blocked
    BEGIN
        UPDATE public.profiles SET role = 'admin' WHERE id = v_fac_id;
        RAISE EXCEPTION 'TEST 5 FAILED: Faculty self-promotion should have been blocked.';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%Only lab administrators can modify user roles%' THEN
            RAISE EXCEPTION 'TEST 5 FAILED with unexpected error: %', SQLERRM;
        END IF;
        RAISE NOTICE 'TEST 5 PASSED: Faculty self-promotion blocked by trigger.';
    END;

    PERFORM set_config('request.jwt.claim.sub', v_lab_id::text, true);
    -- TEST 6: Lab assistant promotion without admin blocked
    BEGIN
        UPDATE public.profiles SET role = 'admin' WHERE id = v_lab_id;
        RAISE EXCEPTION 'TEST 6 FAILED: Lab assistant self-promotion should have been blocked.';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%Only lab administrators can modify user roles%' THEN
            RAISE EXCEPTION 'TEST 6 FAILED with unexpected error: %', SQLERRM;
        END IF;
        RAISE NOTICE 'TEST 6 PASSED: Lab assistant self-promotion blocked by trigger.';
    END;

    -- TEST 2: Bootstrap fails when an administrator already exists
    BEGIN
        PERFORM public.bootstrap_initial_admin('faculty.test@university.edu');
        RAISE EXCEPTION 'TEST 2 FAILED: Secondary bootstrap should have been rejected.';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%Initial administrator already exists%' THEN
            RAISE EXCEPTION 'TEST 2 FAILED with unexpected error: %', SQLERRM;
        END IF;
        RAISE NOTICE 'TEST 2 PASSED: Secondary bootstrap rejected when admin already exists.';
    END;

    -- TEST 9: Bootstrap attempt recorded in audit_logs
    SELECT COUNT(*) INTO v_audit_count
    FROM public.audit_logs
    WHERE record_id = v_stu_id::TEXT
      AND action = 'BOOTSTRAP_FIRST_ADMIN'
      AND new_data IS NOT NULL
      AND new_data->>'role' = 'admin'
      AND performed_by = v_stu_id;

    IF v_audit_count = 0 THEN
        RAISE EXCEPTION 'TEST 9 FAILED: No audit_log entry found for bootstrap operation.';
    END IF;
    RAISE NOTICE 'TEST 9 PASSED: Bootstrap event logged in audit_logs with valid new_data.';

    -- TEST 8: Verify profile escalation trigger remains active
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'trg_prevent_profile_escalation' AND tgenabled = 'O'
    ) THEN
        RAISE EXCEPTION 'TEST 8 FAILED: trg_prevent_profile_escalation trigger is not enabled.';
    END IF;
    RAISE NOTICE 'TEST 8 PASSED: Anti-escalation trigger remains enabled.';
END $$;

ROLLBACK;
