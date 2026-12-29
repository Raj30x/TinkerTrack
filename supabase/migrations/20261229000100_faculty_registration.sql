BEGIN;

-- The enum value is committed by the preceding migration.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS chk_profiles_role;
ALTER TABLE public.access_requests ADD COLUMN applicant_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.access_requests ADD CONSTRAINT faculty_applicant_role
  CHECK (applicant_id IS NULL OR requested_role = 'faculty');
CREATE UNIQUE INDEX access_requests_applicant_id_key ON public.access_requests (applicant_id) WHERE applicant_id IS NOT NULL;

-- Only the signup trigger can bind a request to a newly created account.
CREATE POLICY access_requests_insert_unbound ON public.access_requests
  AS RESTRICTIVE FOR INSERT TO anon, authenticated WITH CHECK (applicant_id IS NULL);

CREATE POLICY borrow_requests_member_cannot_insert ON public.borrow_requests
  AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (NOT EXISTS (
    SELECT FROM public.profiles WHERE id = auth.uid() AND role = 'member'
  ));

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
    IF TG_OP = 'INSERT' AND NEW.role NOT IN ('student'::public.user_role, 'member'::public.user_role) THEN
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

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_full_name TEXT;
    v_student_id TEXT;
    v_department TEXT;
    v_phone TEXT;
    v_reason TEXT;
    v_faculty_application BOOLEAN := COALESCE(NEW.raw_user_meta_data->>'registration_kind' = 'faculty_application', false);
BEGIN
    -- Extract optional registration metadata using standard SQL constructs.
    -- In PostgreSQL, COALESCE and NULLIF are core language syntax, not schema functions.
    v_full_name := COALESCE(
        NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data->>'full_name'), ''),
        NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data->>'name'), ''),
        NULLIF(pg_catalog.split_part(NEW.email, '@', 1), ''),
        'Student Member'
    );
    v_student_id := NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data->>'student_id'), '');
    v_department := NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data->>'department'), '');
    v_phone := NULLIF(pg_catalog.btrim(NEW.raw_user_meta_data->>'phone'), '');

    -- Only this signup path selects the restricted member role.
    -- Fail safely: Propagate errors so an Auth user is never created without its required profile.
    -- If profile creation fails, the outer transaction rolls back the auth.users insert.
    INSERT INTO public.profiles (
        id,
        email,
        full_name,
        student_or_staff_id,
        role,
        department,
        phone,
        created_at,
        updated_at
    ) VALUES (
        NEW.id,
        NEW.email,
        v_full_name,
        v_student_id,
        CASE WHEN v_faculty_application THEN 'member'::public.user_role ELSE 'student'::public.user_role END,
        v_department,
        v_phone,
        pg_catalog.timezone('utc', pg_catalog.now()),
        pg_catalog.timezone('utc', pg_catalog.now())
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
        student_or_staff_id = COALESCE(public.profiles.student_or_staff_id, EXCLUDED.student_or_staff_id),
        department = COALESCE(public.profiles.department, EXCLUDED.department),
        phone = COALESCE(public.profiles.phone, EXCLUDED.phone),
        updated_at = pg_catalog.timezone('utc', pg_catalog.now());

    IF v_faculty_application THEN
        v_reason := pg_catalog.btrim(NEW.raw_user_meta_data->>'faculty_reason');
        IF NEW.email IS NULL OR pg_catalog.length(v_full_name) NOT BETWEEN 2 AND 100
            OR v_department IS NULL OR pg_catalog.length(v_department) NOT BETWEEN 2 AND 100
            OR v_student_id IS NULL OR pg_catalog.length(v_student_id) NOT BETWEEN 2 AND 50
            OR v_reason IS NULL OR pg_catalog.length(v_reason) NOT BETWEEN 10 AND 500 THEN
            RAISE EXCEPTION 'Invalid faculty registration details.';
        END IF;

        INSERT INTO public.access_requests (
            applicant_id, full_name, email, requested_role, department, staff_or_employee_id, reason
        ) VALUES (
            NEW.id, v_full_name, NEW.email, 'faculty', v_department, v_student_id, v_reason
        );
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_access_request(
    p_request_id UUID,
    p_admin_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_req RECORD;
    v_target_user_id UUID;
BEGIN
    -- 1. Ensure caller is authenticated administrator
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Unauthorized: Only laboratory administrators can approve access requests.';
    END IF;

    -- 2. Fetch and lock access request
    SELECT * INTO v_req
    FROM public.access_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF v_req.id IS NULL THEN
        RAISE EXCEPTION 'Access request with ID "%" was not found.', p_request_id;
    END IF;

    IF v_req.status != 'pending' THEN
        RAISE EXCEPTION 'Access request is already % and cannot be approved again.', v_req.status;
    END IF;

    IF v_req.applicant_id IS NOT NULL THEN
        SELECT id INTO v_target_user_id
        FROM public.profiles
        WHERE id = v_req.applicant_id AND role = 'member'
        FOR UPDATE;
        IF v_target_user_id IS NULL THEN
            RAISE EXCEPTION 'The faculty applicant account is no longer eligible.';
        END IF;
    ELSE
        -- Legacy requests may still be processed for existing non-member accounts.
        SELECT id INTO v_target_user_id
        FROM public.profiles
        WHERE lower(email) = lower(v_req.email) AND role <> 'member'
        FOR UPDATE;
    END IF;

    -- 3. Update request status to approved
    UPDATE public.access_requests
    SET status = 'approved',
        reviewed_by = auth.uid(),
        reviewed_at = pg_catalog.timezone('utc', pg_catalog.now()),
        admin_notes = p_admin_notes,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
    WHERE id = p_request_id;

    -- Grant the requested role to the account resolved above.
    IF v_target_user_id IS NOT NULL THEN
        UPDATE public.profiles
        SET role = v_req.requested_role,
            department = COALESCE(v_req.department, public.profiles.department),
            student_or_staff_id = COALESCE(v_req.staff_or_employee_id, public.profiles.student_or_staff_id),
            updated_at = pg_catalog.timezone('utc', pg_catalog.now())
        WHERE id = v_target_user_id;
    END IF;

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'request_id', p_request_id,
        'status', 'approved',
        'requested_role', v_req.requested_role,
        'user_id', v_target_user_id,
        'profile_upgraded', (v_target_user_id IS NOT NULL)
    );
END;
$$;

COMMIT;
