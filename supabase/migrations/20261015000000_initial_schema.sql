-- =====================================================================================
-- TinkerTrack Database Migration: Phase 01 Initial Schema & RLS Security
-- Migration Version: 20261015000000
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description: Core tables, constraints, Row Level Security, atomic procedures,
--              and audit logging for institutional electronics lab operations.
-- =====================================================================================

-- PostgreSQL 13+ natively supports gen_random_uuid()

-- =====================================================================================
-- 1. ENUMS & DOMAINS
-- =====================================================================================

DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('admin', 'lab_assistant', 'faculty', 'student');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE borrow_status AS ENUM (
        'pending',
        'approved',
        'issued',
        'returned',
        'partially_returned',
        'rejected',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE transaction_type AS ENUM (
        'stock_in',
        'stock_out',
        'audit_adjustment',
        'borrow_reserved',
        'borrow_issued',
        'borrow_returned',
        'damaged_loss'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- =====================================================================================
-- 2. USER PROFILES TABLE (Canonical: public.profiles)
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    student_or_staff_id TEXT,
    role user_role NOT NULL DEFAULT 'student',
    department TEXT,
    phone TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

    CONSTRAINT chk_profiles_role CHECK (role IN ('admin', 'lab_assistant', 'faculty', 'student'))
);

-- Backward-compatible view for existing queries expecting user_profiles
-- Configured with security_invoker = true so it strictly enforces underlying table RLS and grants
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

-- Explicitly configure permissions: authenticated users have access; anon has none
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.user_profiles TO authenticated;
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.user_profiles FROM anon;


-- =====================================================================================
-- 3. CATEGORIES & STORAGE LOCATIONS
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.storage_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lab_name TEXT NOT NULL,
    cabinet TEXT NOT NULL,
    shelf TEXT NOT NULL,
    bin TEXT,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_lab_storage UNIQUE (lab_name, cabinet, shelf, bin)
);

-- =====================================================================================
-- 4. COMPONENTS INVENTORY TABLE
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    storage_location_id UUID REFERENCES public.storage_locations(id) ON DELETE SET NULL,
    total_quantity INTEGER NOT NULL DEFAULT 0,
    available_quantity INTEGER NOT NULL DEFAULT 0,
    reserved_quantity INTEGER NOT NULL DEFAULT 0,
    min_threshold INTEGER NOT NULL DEFAULT 5,
    datasheet_url TEXT,
    image_url TEXT,
    package_type TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

    -- Critical integrity constraint: Negative stock is prohibited
    CONSTRAINT chk_positive_quantities CHECK (
        total_quantity >= 0 AND
        available_quantity >= 0 AND
        reserved_quantity >= 0 AND
        (available_quantity + reserved_quantity) <= total_quantity
    )
);

-- =====================================================================================
-- 5. BORROW REQUESTS & ITEMS
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.borrow_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_number TEXT NOT NULL UNIQUE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    purpose TEXT NOT NULL,
    project_name TEXT,
    course_code TEXT,
    status borrow_status NOT NULL DEFAULT 'pending',
    requested_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    expected_return_date TIMESTAMPTZ NOT NULL,
    actual_return_date TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.borrow_request_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID NOT NULL REFERENCES public.borrow_requests(id) ON DELETE CASCADE,
    component_id UUID NOT NULL REFERENCES public.components(id) ON DELETE RESTRICT,
    quantity_requested INTEGER NOT NULL CHECK (quantity_requested > 0),
    quantity_approved INTEGER NOT NULL DEFAULT 0 CHECK (quantity_approved >= 0),
    quantity_issued INTEGER NOT NULL DEFAULT 0 CHECK (quantity_issued >= 0),
    quantity_returned INTEGER NOT NULL DEFAULT 0 CHECK (quantity_returned >= 0),
    status borrow_status NOT NULL DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_request_component UNIQUE (request_id, component_id)
);

-- =====================================================================================
-- 6. INVENTORY TRANSACTIONS & AUDIT LOGS
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.inventory_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_number TEXT NOT NULL UNIQUE,
    component_id UUID NOT NULL REFERENCES public.components(id) ON DELETE RESTRICT,
    transaction_type transaction_type NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    previous_quantity INTEGER NOT NULL CHECK (previous_quantity >= 0),
    new_quantity INTEGER NOT NULL CHECK (new_quantity >= 0),
    reference_request_id UUID REFERENCES public.borrow_requests(id) ON DELETE SET NULL,
    performed_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT NOT NULL,
    old_data JSONB,
    new_data JSONB,
    performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ip_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- =====================================================================================
-- 7. HELPER FUNCTIONS & TRIGGERS
-- =====================================================================================

-- Role checking helpers with SECURITY DEFINER to safely evaluate roles without RLS recursion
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

REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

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

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Prevent privilege escalation on profiles (Requirement 13)
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- If role is changing, verify caller is an admin
    IF NEW.role IS DISTINCT FROM OLD.role THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'admin'
        ) THEN
            RAISE EXCEPTION 'Unauthorized: Only lab administrators can modify user roles.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_role_escalation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prevent_role_escalation() TO authenticated;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_role_escalation();

-- Generate sequential Request Number
CREATE OR REPLACE FUNCTION public.set_request_number()
RETURNS TRIGGER AS $$
DECLARE
    seq_val INT;
BEGIN
    SELECT COALESCE(MAX(SUBSTRING(request_number FROM 10)::INTEGER), 0) + 1
    INTO seq_val
    FROM public.borrow_requests
    WHERE request_number LIKE ('REQ-' || TO_CHAR(NOW(), 'YYYY') || '-%');

    NEW.request_number := 'REQ-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(seq_val::TEXT, 5, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_request_number ON public.borrow_requests;
CREATE TRIGGER trg_set_request_number
BEFORE INSERT ON public.borrow_requests
FOR EACH ROW
WHEN (NEW.request_number IS NULL OR NEW.request_number = '')
EXECUTE FUNCTION public.set_request_number();

-- Generate sequential Transaction Number
CREATE OR REPLACE FUNCTION public.set_transaction_number()
RETURNS TRIGGER AS $$
DECLARE
    seq_val INT;
BEGIN
    SELECT COALESCE(MAX(SUBSTRING(transaction_number FROM 10)::INTEGER), 0) + 1
    INTO seq_val
    FROM public.inventory_transactions
    WHERE transaction_number LIKE ('TXN-' || TO_CHAR(NOW(), 'YYYY') || '-%');

    NEW.transaction_number := 'TXN-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(seq_val::TEXT, 5, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_transaction_number ON public.inventory_transactions;
CREATE TRIGGER trg_set_transaction_number
BEFORE INSERT ON public.inventory_transactions
FOR EACH ROW
WHEN (NEW.transaction_number IS NULL OR NEW.transaction_number = '')
EXECUTE FUNCTION public.set_transaction_number();

-- =====================================================================================
-- 8. ATOMIC STORED PROCEDURES (Atomic Borrow Approval, Issue, Return)
-- =====================================================================================

-- Approve borrow request atomically: reserves component stock
CREATE OR REPLACE FUNCTION public.approve_borrow_request(
    p_request_id UUID,
    p_approver_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_item RECORD;
    v_comp RECORD;
BEGIN
    -- Verify caller identity matches approver if invoked in authenticated context (anti-spoofing)
    IF auth.uid() IS NOT NULL AND auth.uid() != p_approver_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller identity does not match approver ID.';
    END IF;

    -- Verify approver role
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = p_approver_id AND role IN ('admin', 'lab_assistant', 'faculty')
    ) THEN
        RAISE EXCEPTION 'Unauthorized: Only faculty, assistants, or admins can approve requests.';
    END IF;

    -- Verify request is pending
    IF NOT EXISTS (
        SELECT 1 FROM public.borrow_requests
        WHERE id = p_request_id AND status = 'pending'
    ) THEN
        RAISE EXCEPTION 'Request is not in pending status.';
    END IF;

    -- Process each item atomically
    FOR v_item IN
        SELECT * FROM public.borrow_request_items WHERE request_id = p_request_id
    LOOP
        SELECT * INTO v_comp FROM public.components WHERE id = v_item.component_id FOR UPDATE;

        IF v_comp.available_quantity < v_item.quantity_requested THEN
            RAISE EXCEPTION 'Insufficient stock for component % (SKU: %). Requested: %, Available: %',
                v_comp.name, v_comp.sku, v_item.quantity_requested, v_comp.available_quantity;
        END IF;

        -- Shift quantity from available to reserved
        UPDATE public.components
        SET available_quantity = available_quantity - v_item.quantity_requested,
            reserved_quantity = reserved_quantity + v_item.quantity_requested,
            updated_at = timezone('utc', now())
        WHERE id = v_item.component_id;

        -- Update item status
        UPDATE public.borrow_request_items
        SET quantity_approved = v_item.quantity_requested,
            status = 'approved'
        WHERE id = v_item.id;
    END LOOP;

    -- Mark request as approved
    UPDATE public.borrow_requests
    SET status = 'approved',
        approved_by = p_approver_id,
        approved_at = timezone('utc', now()),
        notes = COALESCE(p_notes, notes),
        updated_at = timezone('utc', now())
    WHERE id = p_request_id;

    RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.approve_borrow_request(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_borrow_request(UUID, UUID, TEXT) TO authenticated;

-- Issue hardware loan: converts reserved to issued
CREATE OR REPLACE FUNCTION public.issue_borrow_request(
    p_request_id UUID,
    p_issuer_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_item RECORD;
    v_comp RECORD;
BEGIN
    -- Verify caller identity matches issuer if invoked in authenticated context (anti-spoofing)
    IF auth.uid() IS NOT NULL AND auth.uid() != p_issuer_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller identity does not match issuer ID.';
    END IF;

    -- Verify issuer role
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = p_issuer_id AND role IN ('admin', 'lab_assistant')
    ) THEN
        RAISE EXCEPTION 'Unauthorized: Only lab assistants or admins can issue hardware.';
    END IF;

    -- Process each item
    FOR v_item IN
        SELECT * FROM public.borrow_request_items WHERE request_id = p_request_id
    LOOP
        SELECT * INTO v_comp FROM public.components WHERE id = v_item.component_id FOR UPDATE;

        -- Deduct total and reserved
        UPDATE public.components
        SET total_quantity = total_quantity - v_item.quantity_approved,
            reserved_quantity = reserved_quantity - v_item.quantity_approved,
            updated_at = timezone('utc', now())
        WHERE id = v_item.component_id;

        UPDATE public.borrow_request_items
        SET quantity_issued = v_item.quantity_approved,
            status = 'issued'
        WHERE id = v_item.id;

        -- Log transaction
        INSERT INTO public.inventory_transactions (
            component_id,
            transaction_type,
            quantity,
            previous_quantity,
            new_quantity,
            reference_request_id,
            performed_by,
            notes
        ) VALUES (
            v_item.component_id,
            'borrow_issued',
            v_item.quantity_approved,
            v_comp.available_quantity,
            v_comp.available_quantity,
            p_request_id,
            p_issuer_id,
            COALESCE(p_notes, 'Issued against request ' || p_request_id)
        );
    END LOOP;

    UPDATE public.borrow_requests
    SET status = 'issued',
        notes = COALESCE(p_notes, notes),
        updated_at = timezone('utc', now())
    WHERE id = p_request_id;

    RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.issue_borrow_request(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_borrow_request(UUID, UUID, TEXT) TO authenticated;

-- Return hardware loan: restores total & available quantities
CREATE OR REPLACE FUNCTION public.return_borrow_request(
    p_request_id UUID,
    p_receiver_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_item RECORD;
    v_comp RECORD;
BEGIN
    -- Verify caller identity matches receiver if invoked in authenticated context (anti-spoofing)
    IF auth.uid() IS NOT NULL AND auth.uid() != p_receiver_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller identity does not match receiver ID.';
    END IF;

    -- Verify receiver role
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = p_receiver_id AND role IN ('admin', 'lab_assistant')
    ) THEN
        RAISE EXCEPTION 'Unauthorized: Only lab assistants or admins can receive returned hardware.';
    END IF;

    FOR v_item IN
        SELECT * FROM public.borrow_request_items WHERE request_id = p_request_id
    LOOP
        SELECT * INTO v_comp FROM public.components WHERE id = v_item.component_id FOR UPDATE;

        -- Return quantities to total & available
        UPDATE public.components
        SET total_quantity = total_quantity + v_item.quantity_issued,
            available_quantity = available_quantity + v_item.quantity_issued,
            updated_at = timezone('utc', now())
        WHERE id = v_item.component_id;

        UPDATE public.borrow_request_items
        SET quantity_returned = v_item.quantity_issued,
            status = 'returned'
        WHERE id = v_item.id;

        INSERT INTO public.inventory_transactions (
            component_id,
            transaction_type,
            quantity,
            previous_quantity,
            new_quantity,
            reference_request_id,
            performed_by,
            notes
        ) VALUES (
            v_item.component_id,
            'borrow_returned',
            v_item.quantity_issued,
            v_comp.available_quantity,
            v_comp.available_quantity + v_item.quantity_issued,
            p_request_id,
            p_receiver_id,
            COALESCE(p_notes, 'Hardware returned to lab stock')
        );
    END LOOP;

    UPDATE public.borrow_requests
    SET status = 'returned',
        actual_return_date = timezone('utc', now()),
        notes = COALESCE(p_notes, notes),
        updated_at = timezone('utc', now())
    WHERE id = p_request_id;

    RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.return_borrow_request(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.return_borrow_request(UUID, UUID, TEXT) TO authenticated;

-- =====================================================================================
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- =====================================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.borrow_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.borrow_request_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES:
-- Users can view only their own profile; lab staff/admins/faculty can view all profiles for lab management
DROP POLICY IF EXISTS "profiles_select_auth" ON public.profiles;
CREATE POLICY "profiles_select_auth" ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR public.is_staff()
    );

-- Users can update only their own profile details (excluding role via trigger)
DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self" ON public.profiles
    FOR UPDATE TO authenticated USING (auth.uid() = id);

-- Only admins can insert or delete user profiles
DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;
CREATE POLICY "profiles_admin_all" ON public.profiles
    FOR ALL TO authenticated
    USING (public.is_admin());

-- CATEGORIES:
-- Read by all authenticated users
CREATE POLICY "categories_select_auth" ON public.categories
    FOR SELECT TO authenticated USING (true);

-- Manageable only by admin / lab_assistant
CREATE POLICY "categories_modify_staff" ON public.categories
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant')
        )
    );

-- STORAGE LOCATIONS:
-- Read by all authenticated users
CREATE POLICY "locations_select_auth" ON public.storage_locations
    FOR SELECT TO authenticated USING (true);

-- Manageable only by admin / lab_assistant
CREATE POLICY "locations_modify_staff" ON public.storage_locations
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant')
        )
    );

-- COMPONENTS:
-- Read by all authenticated users (students need to browse catalogue)
CREATE POLICY "components_select_auth" ON public.components
    FOR SELECT TO authenticated USING (true);

-- Modifiable strictly by admin or lab_assistant (students CANNOT modify stock)
CREATE POLICY "components_modify_staff" ON public.components
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant')
        )
    );

-- BORROW REQUESTS:
-- Students can read their own requests; Staff/Faculty can read all requests
CREATE POLICY "borrow_requests_select" ON public.borrow_requests
    FOR SELECT TO authenticated
    USING (
        student_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant', 'faculty')
        )
    );

-- Students can insert their own requests
CREATE POLICY "borrow_requests_insert_student" ON public.borrow_requests
    FOR INSERT TO authenticated
    WITH CHECK (student_id = auth.uid());

-- Staff can update requests (approve/reject/issue/return)
CREATE POLICY "borrow_requests_update_staff" ON public.borrow_requests
    FOR UPDATE TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant', 'faculty')
        )
    );

-- BORROW REQUEST ITEMS:
CREATE POLICY "borrow_request_items_select" ON public.borrow_request_items
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.borrow_requests r
            WHERE r.id = borrow_request_items.request_id AND (
                r.student_id = auth.uid() OR
                EXISTS (
                    SELECT 1 FROM public.profiles
                    WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant', 'faculty')
                )
            )
        )
    );

CREATE POLICY "borrow_request_items_insert" ON public.borrow_request_items
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.borrow_requests r
            WHERE r.id = borrow_request_items.request_id AND r.student_id = auth.uid()
        )
    );

-- INVENTORY TRANSACTIONS:
-- Read by staff and faculty
CREATE POLICY "transactions_select_staff" ON public.inventory_transactions
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant', 'faculty')
        )
    );

-- Insertable only by staff
CREATE POLICY "transactions_insert_staff" ON public.inventory_transactions
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant')
        )
    );

-- AUDIT LOGS:
-- Immutable: Read-only for admins
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'admin'
        )
    );
