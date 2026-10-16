-- =====================================================================================
-- TinkerTrack Database Migration: Phase 03 Authentication & Authorization
-- Migration Version: 20261016000000
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description: Robust Supabase Auth integration, automatic student profile provisioning,
--              anti-privilege escalation enforcement, least-privilege PostgreSQL grants,
--              and role-based RLS policies for Admin, Lab Assistant, Faculty, and Student.
-- =====================================================================================

-- =====================================================================================
-- 0. INSTITUTIONAL ROLE SPECIFICATION & GOVERNANCE MODEL
-- =====================================================================================
-- The TinkerTrack authorization framework enforces four distinct institutional roles:
--
-- 1. 'admin': Laboratory Director / Systems Administrator
--    - Capabilities: Complete lab administration, manage inventory, process all borrowing
--      requests, view transaction ledgers and audit reports, manage user roles.
--    - Restrictions: Cannot demote own account (anti-lockout protection).
--
-- 2. 'lab_assistant': Laboratory Staff Member
--    - Capabilities: Manage routine inventory (components, categories, locations), process
--      eligible borrow requests, issue components, record hardware returns, view inventory
--      movement logs and reports.
--    - Restrictions: Cannot modify user roles, cannot view administrative audit logs,
--      cannot browse arbitrary user profile directories.
--
-- 3. 'faculty': Academic Staff (Professors, Course Instructors, Principal Investigators)
--    - Capabilities: Read permitted component catalog, submit personal borrowing requests
--      for research or course curriculum, view personal borrow request history, view inventory
--      availability reports for academic planning.
--    - Restrictions: CANNOT modify physical inventory stock directly, CANNOT approve student
--      borrowing requests (lab crib checkouts must be handled by lab staff), CANNOT modify
--      user roles, CANNOT view administrative audit logs, CANNOT access broader user directory.
--
-- 4. 'student': Student Laboratory Member
--    - Capabilities: Read permitted component catalog, submit personal borrowing requests
--      (starting strictly in 'pending' status), view personal request history, cancel own
--      pending requests.
--    - Restrictions: CANNOT update physical stock, CANNOT approve requests, CANNOT modify
--      another user's requests, CANNOT insert stock movements, CANNOT view inventory
--      transactions or audit logs, CANNOT modify own or others' roles.
-- =====================================================================================

-- =====================================================================================
-- 1. SECURITY DEFINER ROLE EVALUATION HELPERS (Non-Recursive, Safe Search Path)
-- =====================================================================================

-- Helper: Verify if current authenticated user is an administrator
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER STABLE
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$;

-- Helper: Verify if current authenticated user is a lab assistant
CREATE OR REPLACE FUNCTION public.is_lab_assistant()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER STABLE
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'lab_assistant'
    );
END;
$$;

-- Helper: Verify if current authenticated user is faculty
CREATE OR REPLACE FUNCTION public.is_faculty()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER STABLE
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'faculty'
    );
END;
$$;

-- Helper: Verify if current authenticated user is lab staff (admin or lab_assistant)
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER STABLE
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant', 'faculty')
    );
END;
$$;

-- Helper: Retrieve the role of the current authenticated user
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE plpgsql
SECURITY DEFINER STABLE
SET search_path = ''
AS $$
DECLARE
    v_role public.user_role;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN NULL;
    END IF;
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    RETURN pg_catalog.coalesce(v_role, 'student'::public.user_role);
END;
$$;

-- Secure execution permissions on helper functions
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_lab_assistant() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_lab_assistant() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_faculty() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_faculty() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

-- =====================================================================================
-- 2. AUTOMATIC PROFILE PROVISIONING TRIGGER (Requirement 3 & 4)
-- =====================================================================================

-- Stored function executing on auth.users INSERT to create a student profile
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
BEGIN
    -- Extract optional metadata provided during registration safely
    v_full_name := pg_catalog.coalesce(
        pg_catalog.nullif(pg_catalog.btrim(NEW.raw_user_meta_data->>'full_name'), ''),
        pg_catalog.nullif(pg_catalog.btrim(NEW.raw_user_meta_data->>'name'), ''),
        pg_catalog.split_part(NEW.email, '@', 1)
    );
    v_student_id := pg_catalog.nullif(pg_catalog.btrim(NEW.raw_user_meta_data->>'student_id'), '');
    v_department := pg_catalog.nullif(pg_catalog.btrim(NEW.raw_user_meta_data->>'department'), '');
    v_phone := pg_catalog.nullif(pg_catalog.btrim(NEW.raw_user_meta_data->>'phone'), '');

    -- Newly registered users strictly receive the 'student' role by default
    -- Never trust or accept privileged role values passed via user metadata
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
        'student'::public.user_role,
        v_department,
        v_phone,
        pg_catalog.timezone('utc', pg_catalog.now()),
        pg_catalog.timezone('utc', pg_catalog.now())
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
        -- Crucial: role is NEVER updated on conflict to prevent escalation
    WHERE public.profiles.id = NEW.id;

    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;

-- Attach trigger to auth.users if auth schema is present
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
        DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
        CREATE TRIGGER on_auth_user_created
            AFTER INSERT ON auth.users
            FOR EACH ROW
            EXECUTE FUNCTION public.handle_new_user();
    END IF;
END $$;

-- =====================================================================================
-- 3. ANTI-PRIVILEGE ESCALATION TRIGGER ON PROFILES (Requirement 4 & 5)
-- =====================================================================================

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Check on UPDATE: If role is being changed, caller must be an authenticated administrator
    IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
        IF auth.uid() IS NOT NULL THEN
            IF NOT public.is_admin() THEN
                RAISE EXCEPTION 'Security Violation: Only lab administrators can modify user roles.';
            END IF;
        END IF;
    END IF;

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

    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() TO authenticated;

DROP TRIGGER IF EXISTS trg_prevent_profile_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_escalation
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- =====================================================================================
-- 4. LEAST-PRIVILEGE POSTGRESQL GRANTS (Database Security Requirement 2)
-- =====================================================================================

-- Revoke all permissions from unauthenticated 'anon' role
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, PUBLIC;

-- Grant minimal permissions to 'authenticated' role
GRANT USAGE ON SCHEMA public TO authenticated;

-- Table-specific grants for authenticated users (enforced and filtered by RLS)
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT INSERT ON public.profiles TO authenticated;

GRANT SELECT ON public.categories TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;

GRANT SELECT ON public.storage_locations TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.storage_locations TO authenticated;

GRANT SELECT ON public.components TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.components TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.borrow_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.borrow_request_items TO authenticated;

GRANT SELECT, INSERT ON public.inventory_transactions TO authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;

GRANT SELECT ON public.user_profiles TO authenticated;

-- =====================================================================================
-- 5. LEAST-PRIVILEGE ROW LEVEL SECURITY (RLS) POLICIES
-- =====================================================================================

-- Ensure RLS is enabled on all public domain tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.borrow_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.borrow_request_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- -------------------------------------------------------------------------------------
-- 5.1 PROFILES POLICIES
-- Users can access their own profile; only authorized administrators can access
-- broader profile information (Requirement 3).
-- -------------------------------------------------------------------------------------

DROP POLICY IF EXISTS "profiles_select_auth" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_auth" ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
CREATE POLICY "profiles_insert_self" ON public.profiles
    FOR INSERT TO authenticated
    WITH CHECK (
        id = auth.uid()
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self" ON public.profiles
    FOR UPDATE TO authenticated
    USING (
        id = auth.uid()
        OR public.is_admin()
    )
    WITH CHECK (
        id = auth.uid()
        OR public.is_admin()
    );

DROP POLICY IF EXISTS "profiles_admin_manage" ON public.profiles;
CREATE POLICY "profiles_admin_manage" ON public.profiles
    FOR ALL TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

-- -------------------------------------------------------------------------------------
-- 5.2 CATEGORIES & STORAGE LOCATIONS POLICIES
-- Students & Faculty can read; Admin and Lab Assistant can manage routine inventory.
-- -------------------------------------------------------------------------------------

DROP POLICY IF EXISTS "categories_select_auth" ON public.categories;
CREATE POLICY "categories_select_auth" ON public.categories
    FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS "categories_staff_manage" ON public.categories;
CREATE POLICY "categories_staff_manage" ON public.categories
    FOR ALL TO authenticated
    USING (public.is_admin() OR public.is_lab_assistant())
    WITH CHECK (public.is_admin() OR public.is_lab_assistant());

DROP POLICY IF EXISTS "locations_select_auth" ON public.storage_locations;
CREATE POLICY "locations_select_auth" ON public.storage_locations
    FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS "locations_staff_manage" ON public.storage_locations;
CREATE POLICY "locations_staff_manage" ON public.storage_locations
    FOR ALL TO authenticated
    USING (public.is_admin() OR public.is_lab_assistant())
    WITH CHECK (public.is_admin() OR public.is_lab_assistant());

-- -------------------------------------------------------------------------------------
-- 5.3 COMPONENTS POLICIES
-- Students & Faculty can read permitted catalog records.
-- Students & Faculty CANNOT update physical stock or modify catalog.
-- Admin and Lab Assistant can manage components.
-- -------------------------------------------------------------------------------------

DROP POLICY IF EXISTS "components_select_auth" ON public.components;
CREATE POLICY "components_select_auth" ON public.components
    FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS "components_staff_manage" ON public.components;
CREATE POLICY "components_staff_manage" ON public.components
    FOR ALL TO authenticated
    USING (public.is_admin() OR public.is_lab_assistant())
    WITH CHECK (public.is_admin() OR public.is_lab_assistant());

-- -------------------------------------------------------------------------------------
-- 5.4 BORROW REQUESTS POLICIES
-- Students and Faculty can create requests and view personal request history.
-- Students and Faculty CANNOT approve requests or modify another user's requests.
-- Admin and Lab Assistant can view and process eligible borrowing requests.
-- -------------------------------------------------------------------------------------

DROP POLICY IF EXISTS "borrow_requests_select" ON public.borrow_requests;
DROP POLICY IF EXISTS "borrow_requests_select_auth" ON public.borrow_requests;
CREATE POLICY "borrow_requests_select_auth" ON public.borrow_requests
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR student_id = auth.uid()
        OR public.is_admin()
        OR public.is_lab_assistant()
    );

DROP POLICY IF EXISTS "borrow_requests_insert_student" ON public.borrow_requests;
DROP POLICY IF EXISTS "borrow_requests_insert_owner" ON public.borrow_requests;
CREATE POLICY "borrow_requests_insert_owner" ON public.borrow_requests
    FOR INSERT TO authenticated
    WITH CHECK (
        (user_id = auth.uid() OR student_id = auth.uid())
        AND status = 'pending'
    );

DROP POLICY IF EXISTS "borrow_requests_update_staff" ON public.borrow_requests;
CREATE POLICY "borrow_requests_update_staff" ON public.borrow_requests
    FOR UPDATE TO authenticated
    USING (
        public.is_admin()
        OR public.is_lab_assistant()
    )
    WITH CHECK (
        public.is_admin()
        OR public.is_lab_assistant()
    );

-- Allow requesters (students/faculty) to cancel ONLY their own pending requests
DROP POLICY IF EXISTS "borrow_requests_cancel_student" ON public.borrow_requests;
CREATE POLICY "borrow_requests_cancel_student" ON public.borrow_requests
    FOR UPDATE TO authenticated
    USING (
        (user_id = auth.uid() OR student_id = auth.uid())
        AND status = 'pending'
    )
    WITH CHECK (
        (user_id = auth.uid() OR student_id = auth.uid())
        AND status = 'cancelled'
    );

-- -------------------------------------------------------------------------------------
-- 5.5 BORROW REQUEST ITEMS POLICIES
-- Students and Faculty can only access items of requests they own.
-- Admin and Lab Assistant can access and manage all request items.
-- -------------------------------------------------------------------------------------

DROP POLICY IF EXISTS "borrow_request_items_select" ON public.borrow_request_items;
DROP POLICY IF EXISTS "borrow_request_items_select_auth" ON public.borrow_request_items;
CREATE POLICY "borrow_request_items_select_auth" ON public.borrow_request_items
    FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR public.is_lab_assistant()
        OR EXISTS (
            SELECT 1 FROM public.borrow_requests r
            WHERE r.id = borrow_request_items.request_id AND (
                r.user_id = auth.uid() OR r.student_id = auth.uid()
            )
        )
    );

DROP POLICY IF EXISTS "borrow_request_items_insert" ON public.borrow_request_items;
DROP POLICY IF EXISTS "borrow_request_items_insert_owner" ON public.borrow_request_items;
CREATE POLICY "borrow_request_items_insert_owner" ON public.borrow_request_items
    FOR INSERT TO authenticated
    WITH CHECK (
        public.is_admin()
        OR public.is_lab_assistant()
        OR EXISTS (
            SELECT 1 FROM public.borrow_requests r
            WHERE r.id = borrow_request_items.request_id AND (
                (r.user_id = auth.uid() OR r.student_id = auth.uid())
                AND r.status = 'pending'
            )
        )
    );

DROP POLICY IF EXISTS "borrow_request_items_staff_manage" ON public.borrow_request_items;
CREATE POLICY "borrow_request_items_staff_manage" ON public.borrow_request_items
    FOR ALL TO authenticated
    USING (public.is_admin() OR public.is_lab_assistant())
    WITH CHECK (public.is_admin() OR public.is_lab_assistant());

-- -------------------------------------------------------------------------------------
-- 5.6 INVENTORY TRANSACTIONS POLICIES
-- Students & Faculty CANNOT view transactions or insert stock movements directly.
-- Admin and Lab Assistant can view transactions and log stock movements.
-- -------------------------------------------------------------------------------------

DROP POLICY IF EXISTS "transactions_select_staff" ON public.inventory_transactions;
CREATE POLICY "transactions_select_staff" ON public.inventory_transactions
    FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR public.is_lab_assistant()
    );

DROP POLICY IF EXISTS "transactions_insert_staff" ON public.inventory_transactions;
CREATE POLICY "transactions_insert_staff" ON public.inventory_transactions
    FOR INSERT TO authenticated
    WITH CHECK (
        public.is_admin()
        OR public.is_lab_assistant()
    );

-- -------------------------------------------------------------------------------------
-- 5.7 AUDIT LOGS POLICIES
-- Accessible strictly to administrators.
-- -------------------------------------------------------------------------------------

DROP POLICY IF EXISTS "audit_logs_select_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
    FOR SELECT TO authenticated
    USING (public.is_admin());

-- =====================================================================================
-- 6. USER PROFILES VIEW REFRESH
-- Ensure user_profiles view continues to enforce security_invoker = true
-- =====================================================================================

CREATE OR REPLACE VIEW public.user_profiles
WITH (security_invoker = true)
AS
SELECT
    id,
    email,
    full_name,
    role,
    department,
    student_or_staff_id AS student_id,
    phone,
    created_at,
    updated_at
FROM public.profiles;

-- Grant permissions on the view
REVOKE ALL ON public.user_profiles FROM anon;
GRANT SELECT ON public.user_profiles TO authenticated;

-- =====================================================================================
-- 7. FIRST-ADMINISTRATOR BOOTSTRAP PROCEDURE (Requirement 6)
-- =====================================================================================
-- Controlled, secure function for bootstrapping the initial system administrator.
-- Enforces that:
--   1. Can ONLY be invoked when ZERO administrators exist in the entire database.
--   2. Target profile must already be registered in public.profiles.
--   3. Revoked from anon and authenticated; executable only by service_role / superuser.
--   4. Automatically logs an audit event upon promotion.
-- =====================================================================================

CREATE OR REPLACE FUNCTION public.bootstrap_initial_admin(p_admin_email TEXT)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_admin_count INT;
    v_target_id UUID;
BEGIN
    -- Input sanitization
    IF p_admin_email IS NULL OR pg_catalog.btrim(p_admin_email) = '' THEN
        RAISE EXCEPTION 'Bootstrap Violation: Admin email address must be provided.';
    END IF;

    -- Anti-tampering check: ensure NO administrator currently exists in the database
    SELECT pg_catalog.count(*) INTO v_admin_count
    FROM public.profiles
    WHERE role = 'admin'::public.user_role;

    IF v_admin_count > 0 THEN
        RAISE EXCEPTION 'Bootstrap Violation: Initial administrator already exists (% admin(s) present). New administrators must be promoted by an existing administrator.', v_admin_count;
    END IF;

    -- Verify the target user profile exists
    SELECT id INTO v_target_id
    FROM public.profiles
    WHERE email = pg_catalog.btrim(p_admin_email);

    IF v_target_id IS NULL THEN
        RAISE EXCEPTION 'Bootstrap Violation: User with email "%" does not exist. The user must register first.', p_admin_email;
    END IF;

    -- Elevate target user to admin role
    UPDATE public.profiles
    SET
        role = 'admin'::public.user_role,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
    WHERE id = v_target_id;

    -- Log to audit_logs if table is present
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'audit_logs') THEN
        INSERT INTO public.audit_logs (
            table_name,
            record_id,
            action,
            performed_by,
            new_state
        ) VALUES (
            'profiles',
            v_target_id,
            'BOOTSTRAP_FIRST_ADMIN',
            v_target_id,
            pg_catalog.jsonb_build_object(
                'email', p_admin_email,
                'role', 'admin',
                'promoted_via', 'bootstrap_initial_admin'
            )
        );
    END IF;

    RETURN true;
END;
$$;

-- Restrict execution: NEVER grant to anon or authenticated
REVOKE EXECUTE ON FUNCTION public.bootstrap_initial_admin(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_initial_admin(TEXT) TO service_role;
