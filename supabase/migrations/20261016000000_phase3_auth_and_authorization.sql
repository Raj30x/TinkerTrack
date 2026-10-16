-- =====================================================================================
-- TinkerTrack Database Migration: Phase 03 Authentication & Authorization
-- Migration Version: 20261016000000
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description: Robust Supabase Auth integration, automatic student profile provisioning,
--              anti-privilege escalation enforcement, least-privilege PostgreSQL grants,
--              and role-based RLS policies for Admin, Lab Assistant, and Student.
-- =====================================================================================

-- =====================================================================================
-- 1. SECURITY DEFINER ROLE EVALUATION HELPERS (Non-Recursive)
-- =====================================================================================

-- Helper: Verify if current authenticated user is an administrator
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER STABLE
SET search_path = public, pg_temp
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
SET search_path = public, pg_temp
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

-- Helper: Verify if current authenticated user is staff (admin, lab_assistant, faculty)
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER STABLE
SET search_path = public, pg_temp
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
SET search_path = public, pg_temp
AS $$
DECLARE
    v_role public.user_role;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN NULL;
    END IF;
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
    RETURN COALESCE(v_role, 'student'::public.user_role);
END;
$$;

-- Secure execution permissions on helper functions
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_lab_assistant() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_lab_assistant() TO authenticated;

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
SET search_path = public, pg_temp
AS $$
DECLARE
    v_full_name TEXT;
    v_student_id TEXT;
    v_department TEXT;
    v_phone TEXT;
BEGIN
    -- Extract optional metadata provided during registration
    v_full_name := COALESCE(
        NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
        NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''),
        split_part(NEW.email, '@', 1)
    );
    v_student_id := NULLIF(TRIM(NEW.raw_user_meta_data->>'student_id'), '');
    v_department := NULLIF(TRIM(NEW.raw_user_meta_data->>'department'), '');
    v_phone := NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '');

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
        'student',
        v_department,
        v_phone,
        timezone('utc', now()),
        timezone('utc', now())
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = timezone('utc', now())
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
SET search_path = public, pg_temp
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
    IF TG_OP = 'INSERT' AND NEW.role != 'student' THEN
        IF auth.uid() IS NOT NULL THEN
            IF NOT public.is_admin() THEN
                -- Force role to student for self-registration or non-admin inserts
                NEW.role := 'student';
            END IF;
        ELSE
            -- System / trigger context without authenticated user defaults to student
            NEW.role := 'student';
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
-- Students can read; Admin and Lab Assistant can manage routine inventory.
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
-- Students can read permitted catalog records.
-- Students CANNOT update physical stock or modify catalog.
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
-- Students can create requests and view personal request history.
-- Students CANNOT approve requests or modify another user's requests.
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

-- Allow students to cancel ONLY their own pending requests (cannot approve or escalate)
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
-- Students can only access items of requests they own.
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
-- Students CANNOT view transactions or insert stock movements directly.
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
