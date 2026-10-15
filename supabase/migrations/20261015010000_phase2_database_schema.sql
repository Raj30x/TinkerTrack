-- =====================================================================================
-- TinkerTrack Database Migration: Phase 02 Database Architecture & Schema Foundation
-- Migration Version: 20261015010000
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description: Normalized tables, strict stock constraints, anti-privilege escalation,
--              updated_at triggers, borrow request items quantity relations, and RLS.
-- =====================================================================================

-- PostgreSQL 13+ natively supports gen_random_uuid() in pg_catalog

-- =====================================================================================
-- 1. ENUMS & DOMAIN TYPES
-- =====================================================================================

-- Ensure user_role enum supports required roles: admin, lab_assistant, student
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('admin', 'lab_assistant', 'faculty', 'student');
    END IF;
END $$;

-- Ensure borrow_status enum is defined
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'borrow_status') THEN
        CREATE TYPE borrow_status AS ENUM (
            'pending',
            'approved',
            'issued',
            'returned',
            'partially_returned',
            'rejected',
            'cancelled'
        );
    END IF;
END $$;

-- Ensure transaction_type enum is defined
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'transaction_type') THEN
        CREATE TYPE transaction_type AS ENUM (
            'stock_in',
            'stock_out',
            'audit_adjustment',
            'borrow_reserved',
            'borrow_issued',
            'borrow_returned',
            'damaged_loss'
        );
    END IF;
END $$;

-- =====================================================================================
-- 2. UPDATED_AT TRIGGER FUNCTION
-- =====================================================================================

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================================================
-- 3. PROFILES TABLE (Requirement 1)
-- =====================================================================================

-- Create the canonical profiles table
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

    -- Supported roles per requirement: admin, lab_assistant, student (faculty allowed as academic staff)
    CONSTRAINT chk_profiles_role CHECK (role IN ('admin', 'lab_assistant', 'faculty', 'student'))
);

-- Index for role lookup and department filtering
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);


-- Automatic updated_at trigger on profiles
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- Anti-Privilege Escalation Trigger (Requirement 1):
-- Prevents standard users from escalating their role to admin/lab_assistant upon registration or update.
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_caller_role public.user_role;
BEGIN
    -- Check on UPDATE: If role is being changed, caller must be an existing admin
    IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
        -- Allow service_role / migrations (auth.uid() is null in migration contexts)
        IF auth.uid() IS NOT NULL THEN
            SELECT role INTO v_caller_role FROM public.profiles WHERE id = auth.uid();
            IF v_caller_role IS DISTINCT FROM 'admin' THEN
                RAISE EXCEPTION 'Security Violation: Only lab administrators can modify user roles.';
            END IF;
        END IF;
    END IF;

    -- Check on INSERT: A user self-registering cannot choose an admin or lab_assistant role
    IF TG_OP = 'INSERT' AND NEW.role IN ('admin', 'lab_assistant') THEN
        IF auth.uid() IS NOT NULL THEN
            SELECT role INTO v_caller_role FROM public.profiles WHERE id = auth.uid();
            IF v_caller_role IS DISTINCT FROM 'admin' THEN
                -- Force default to student role for self-registration
                NEW.role := 'student';
            END IF;
        ELSE
            -- In self-registration trigger context where auth.uid() is not yet established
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

-- Provide backward-compatible view for existing code querying user_profiles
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
-- 4. CATEGORIES TABLE (Requirement 2)
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,
    parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Ensure updated_at column exists if table was created in Phase 1 without it
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

-- Prevent duplicate category names (case-insensitive and trimmed)
CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_name_normalized
ON public.categories (LOWER(TRIM(name)));

-- Slug uniqueness
CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_slug_normalized
ON public.categories (LOWER(TRIM(slug)));

-- Updated_at trigger for categories
DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
BEFORE UPDATE ON public.categories
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================================================
-- 5. STORAGE LOCATIONS TABLE (Institutional Bin Coordinates)
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.storage_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lab_name TEXT NOT NULL,
    cabinet TEXT NOT NULL,
    shelf TEXT NOT NULL,
    bin TEXT,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_lab_storage_bins UNIQUE (lab_name, cabinet, shelf, bin)
);

ALTER TABLE public.storage_locations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

DROP TRIGGER IF EXISTS trg_storage_locations_updated_at ON public.storage_locations;
CREATE TRIGGER trg_storage_locations_updated_at
BEFORE UPDATE ON public.storage_locations
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================================================
-- 6. COMPONENTS TABLE (Requirement 3)
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku TEXT NOT NULL,
    name TEXT NOT NULL,
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    manufacturer TEXT,
    manufacturer_part_number TEXT,
    package_type TEXT,
    description TEXT,
    unit_of_measurement TEXT NOT NULL DEFAULT 'pcs',
    quantity_on_hand INTEGER NOT NULL DEFAULT 0,
    quantity_reserved INTEGER NOT NULL DEFAULT 0,
    min_threshold INTEGER NOT NULL DEFAULT 5,
    storage_location TEXT,
    storage_location_id UUID REFERENCES public.storage_locations(id) ON DELETE SET NULL,
    datasheet_url TEXT,
    image_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Ensure all required Phase 2 columns exist if components was created in Phase 1
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS manufacturer TEXT;
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS manufacturer_part_number TEXT;
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS package_type TEXT;
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS unit_of_measurement TEXT NOT NULL DEFAULT 'pcs';
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS quantity_on_hand INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS quantity_reserved INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS storage_location TEXT;
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

-- Maintain backward-compatible columns (total_quantity, available_quantity, reserved_quantity)
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS total_quantity INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS available_quantity INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.components ADD COLUMN IF NOT EXISTS reserved_quantity INTEGER NOT NULL DEFAULT 0;

-- Sync existing data between total_quantity / quantity_on_hand and reserved quantities
UPDATE public.components
SET
    quantity_on_hand = GREATEST(quantity_on_hand, total_quantity),
    quantity_reserved = GREATEST(quantity_reserved, reserved_quantity),
    total_quantity = GREATEST(quantity_on_hand, total_quantity),
    reserved_quantity = GREATEST(quantity_reserved, reserved_quantity),
    available_quantity = GREATEST(0, GREATEST(quantity_on_hand, total_quantity) - GREATEST(quantity_reserved, reserved_quantity));

-- Synchronize quantity columns automatically via trigger
CREATE OR REPLACE FUNCTION public.sync_component_quantities()
RETURNS TRIGGER AS $$
BEGIN
    -- Synchronize quantity_on_hand with total_quantity
    IF NEW.quantity_on_hand IS DISTINCT FROM OLD.quantity_on_hand THEN
        NEW.total_quantity := NEW.quantity_on_hand;
    ELSIF NEW.total_quantity IS DISTINCT FROM OLD.total_quantity THEN
        NEW.quantity_on_hand := NEW.total_quantity;
    END IF;

    -- Synchronize quantity_reserved with reserved_quantity
    IF NEW.quantity_reserved IS DISTINCT FROM OLD.quantity_reserved THEN
        NEW.reserved_quantity := NEW.quantity_reserved;
    ELSIF NEW.reserved_quantity IS DISTINCT FROM OLD.reserved_quantity THEN
        NEW.quantity_reserved := NEW.reserved_quantity;
    END IF;

    -- Available stock is always physical stock minus reserved stock
    NEW.available_quantity := NEW.quantity_on_hand - NEW.quantity_reserved;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_component_quantities ON public.components;
CREATE TRIGGER trg_sync_component_quantities
BEFORE INSERT OR UPDATE ON public.components
FOR EACH ROW
EXECUTE FUNCTION public.sync_component_quantities();

-- Drop existing constraints if they exist to re-add strict normalized constraints
ALTER TABLE public.components DROP CONSTRAINT IF EXISTS chk_positive_physical_stock;
ALTER TABLE public.components DROP CONSTRAINT IF EXISTS chk_positive_reserved_stock;
ALTER TABLE public.components DROP CONSTRAINT IF EXISTS chk_reserved_not_exceed_physical;
ALTER TABLE public.components DROP CONSTRAINT IF EXISTS chk_positive_quantities;

-- Enforce strict invariants (Requirement 3):
-- 1. Non-negative physical stock
ALTER TABLE public.components ADD CONSTRAINT chk_positive_physical_stock
    CHECK (quantity_on_hand >= 0);

-- 2. Non-negative reserved stock
ALTER TABLE public.components ADD CONSTRAINT chk_positive_reserved_stock
    CHECK (quantity_reserved >= 0);

-- 3. Reserved quantity cannot exceed physical stock
ALTER TABLE public.components ADD CONSTRAINT chk_reserved_not_exceed_physical
    CHECK (quantity_reserved <= quantity_on_hand);

-- 4. Backward-compatible quantities check
ALTER TABLE public.components ADD CONSTRAINT chk_positive_quantities
    CHECK (
        total_quantity >= 0 AND
        available_quantity >= 0 AND
        reserved_quantity >= 0 AND
        (available_quantity + reserved_quantity) <= total_quantity
    );

-- Unique SKU constraint (case-insensitive and trimmed)
CREATE UNIQUE INDEX IF NOT EXISTS uq_components_sku_normalized
ON public.components (UPPER(TRIM(sku)));

-- Helpful performance indexes
CREATE INDEX IF NOT EXISTS idx_components_category ON public.components(category_id);
CREATE INDEX IF NOT EXISTS idx_components_location ON public.components(storage_location_id);
CREATE INDEX IF NOT EXISTS idx_components_active_status ON public.components(is_active);
CREATE INDEX IF NOT EXISTS idx_components_mpn ON public.components(LOWER(manufacturer_part_number)) WHERE manufacturer_part_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_components_low_stock ON public.components(quantity_on_hand, min_threshold) WHERE is_active = true;

-- Updated_at trigger for components
DROP TRIGGER IF EXISTS trg_components_updated_at ON public.components;
CREATE TRIGGER trg_components_updated_at
BEFORE UPDATE ON public.components
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================================================
-- 7. BORROW REQUESTS TABLE (Requirement 4)
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.borrow_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_number TEXT NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    student_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
    purpose TEXT NOT NULL,
    project_name TEXT,
    course_code TEXT,
    required_date TIMESTAMPTZ NOT NULL,
    expected_return_date TIMESTAMPTZ,
    actual_return_date TIMESTAMPTZ,
    status borrow_status NOT NULL DEFAULT 'pending',
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    approved_at TIMESTAMPTZ,
    review_notes TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Ensure all Phase 2 columns exist
ALTER TABLE public.borrow_requests ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.borrow_requests ADD COLUMN IF NOT EXISTS required_date TIMESTAMPTZ;
ALTER TABLE public.borrow_requests ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.borrow_requests ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE public.borrow_requests ADD COLUMN IF NOT EXISTS review_notes TEXT;
ALTER TABLE public.borrow_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

-- Sync user_id <-> student_id and required_date <-> expected_return_date
UPDATE public.borrow_requests
SET
    user_id = COALESCE(user_id, student_id),
    student_id = COALESCE(student_id, user_id),
    required_date = COALESCE(required_date, expected_return_date, timezone('utc', now()) + INTERVAL '7 days'),
    expected_return_date = COALESCE(expected_return_date, required_date),
    reviewed_by = COALESCE(reviewed_by, approved_by),
    approved_by = COALESCE(approved_by, reviewed_by),
    reviewed_at = COALESCE(reviewed_at, approved_at),
    approved_at = COALESCE(approved_at, reviewed_at),
    review_notes = COALESCE(review_notes, notes),
    notes = COALESCE(notes, review_notes);

-- Synchronize borrow request column aliases via trigger
CREATE OR REPLACE FUNCTION public.sync_borrow_request_fields()
RETURNS TRIGGER AS $$
BEGIN
    NEW.user_id := COALESCE(NEW.user_id, NEW.student_id);
    NEW.student_id := COALESCE(NEW.student_id, NEW.user_id);
    NEW.required_date := COALESCE(NEW.required_date, NEW.expected_return_date);
    NEW.expected_return_date := COALESCE(NEW.expected_return_date, NEW.required_date);
    NEW.reviewed_by := COALESCE(NEW.reviewed_by, NEW.approved_by);
    NEW.approved_by := COALESCE(NEW.approved_by, NEW.reviewed_by);
    NEW.reviewed_at := COALESCE(NEW.reviewed_at, NEW.approved_at);
    NEW.approved_at := COALESCE(NEW.approved_at, NEW.reviewed_at);
    NEW.review_notes := COALESCE(NEW.review_notes, NEW.notes);
    NEW.notes := COALESCE(NEW.notes, NEW.review_notes);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_borrow_request_fields ON public.borrow_requests;
CREATE TRIGGER trg_sync_borrow_request_fields
BEFORE INSERT OR UPDATE ON public.borrow_requests
FOR EACH ROW
EXECUTE FUNCTION public.sync_borrow_request_fields();

-- Indexes for borrow_requests
CREATE INDEX IF NOT EXISTS idx_borrow_requests_user ON public.borrow_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_borrow_requests_status ON public.borrow_requests(status);
CREATE INDEX IF NOT EXISTS idx_borrow_requests_required_date ON public.borrow_requests(required_date);

-- Updated_at trigger for borrow_requests
DROP TRIGGER IF EXISTS trg_borrow_requests_updated_at ON public.borrow_requests;
CREATE TRIGGER trg_borrow_requests_updated_at
BEFORE UPDATE ON public.borrow_requests
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- Sequential Request Number trigger
CREATE OR REPLACE FUNCTION public.generate_request_number()
RETURNS TRIGGER AS $$
DECLARE
    seq_val INT;
BEGIN
    IF NEW.request_number IS NULL OR NEW.request_number = '' THEN
        SELECT COALESCE(MAX(SUBSTRING(request_number FROM 10)::INTEGER), 0) + 1
        INTO seq_val
        FROM public.borrow_requests
        WHERE request_number LIKE ('REQ-' || TO_CHAR(NOW(), 'YYYY') || '-%');

        NEW.request_number := 'REQ-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(seq_val::TEXT, 5, '0');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_request_number ON public.borrow_requests;
CREATE TRIGGER trg_set_request_number
BEFORE INSERT ON public.borrow_requests
FOR EACH ROW
EXECUTE FUNCTION public.generate_request_number();

-- =====================================================================================
-- 8. BORROW REQUEST ITEMS TABLE (Requirement 5)
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.borrow_request_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID NOT NULL REFERENCES public.borrow_requests(id) ON DELETE CASCADE,
    component_id UUID NOT NULL REFERENCES public.components(id) ON DELETE RESTRICT,
    quantity_requested INTEGER NOT NULL,
    quantity_approved INTEGER NOT NULL DEFAULT 0,
    quantity_issued INTEGER NOT NULL DEFAULT 0,
    quantity_returned INTEGER NOT NULL DEFAULT 0,
    status borrow_status NOT NULL DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

    -- Prevent multiple entries of same component within single request
    CONSTRAINT uq_request_component_item UNIQUE (request_id, component_id)
);

-- Ensure created_at and updated_at exist if table was initialized previously
ALTER TABLE public.borrow_request_items ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());
ALTER TABLE public.borrow_request_items ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

-- Drop existing constraints to apply precise relational quantity constraints (Requirement 5)
ALTER TABLE public.borrow_request_items DROP CONSTRAINT IF EXISTS chk_quantity_requested_positive;
ALTER TABLE public.borrow_request_items DROP CONSTRAINT IF EXISTS chk_quantity_approved_valid;
ALTER TABLE public.borrow_request_items DROP CONSTRAINT IF EXISTS chk_quantity_issued_valid;
ALTER TABLE public.borrow_request_items DROP CONSTRAINT IF EXISTS chk_quantity_returned_valid;

-- 1. Requested quantity must be positive
ALTER TABLE public.borrow_request_items ADD CONSTRAINT chk_quantity_requested_positive
    CHECK (quantity_requested > 0);

-- 2. Approved quantity must be non-negative and cannot exceed requested quantity
ALTER TABLE public.borrow_request_items ADD CONSTRAINT chk_quantity_approved_valid
    CHECK (quantity_approved >= 0 AND quantity_approved <= quantity_requested);

-- 3. Issued quantity must be non-negative and cannot exceed approved quantity
ALTER TABLE public.borrow_request_items ADD CONSTRAINT chk_quantity_issued_valid
    CHECK (quantity_issued >= 0 AND quantity_issued <= quantity_approved);

-- 4. Returned quantity must be non-negative and cannot exceed issued quantity
ALTER TABLE public.borrow_request_items ADD CONSTRAINT chk_quantity_returned_valid
    CHECK (quantity_returned >= 0 AND quantity_returned <= quantity_issued);

-- Indexes for borrow_request_items
CREATE INDEX IF NOT EXISTS idx_borrow_items_request ON public.borrow_request_items(request_id);
CREATE INDEX IF NOT EXISTS idx_borrow_items_component ON public.borrow_request_items(component_id);

-- Updated_at trigger for borrow_request_items
DROP TRIGGER IF EXISTS trg_borrow_items_updated_at ON public.borrow_request_items;
CREATE TRIGGER trg_borrow_items_updated_at
BEFORE UPDATE ON public.borrow_request_items
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================================================
-- 9. INVENTORY TRANSACTIONS TABLE (Requirement 6)
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.inventory_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_number TEXT NOT NULL UNIQUE,
    component_id UUID NOT NULL REFERENCES public.components(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    performed_by UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
    transaction_type transaction_type NOT NULL,
    quantity_delta INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    previous_quantity INTEGER NOT NULL DEFAULT 0,
    new_quantity INTEGER NOT NULL DEFAULT 0,
    borrow_request_id UUID REFERENCES public.borrow_requests(id) ON DELETE SET NULL,
    reference_request_id UUID REFERENCES public.borrow_requests(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Ensure all Phase 2 columns exist
ALTER TABLE public.inventory_transactions ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.inventory_transactions ADD COLUMN IF NOT EXISTS quantity_delta INTEGER;
ALTER TABLE public.inventory_transactions ADD COLUMN IF NOT EXISTS borrow_request_id UUID REFERENCES public.borrow_requests(id) ON DELETE SET NULL;

-- Synchronize delta and quantity columns for existing records
UPDATE public.inventory_transactions
SET
    user_id = COALESCE(user_id, performed_by),
    performed_by = COALESCE(performed_by, user_id),
    borrow_request_id = COALESCE(borrow_request_id, reference_request_id),
    reference_request_id = COALESCE(reference_request_id, borrow_request_id),
    quantity_delta = COALESCE(
        quantity_delta,
        CASE
            WHEN transaction_type IN ('stock_out', 'borrow_issued', 'damaged_loss') THEN -ABS(quantity)
            ELSE ABS(quantity)
        END
    );

-- Synchronize transaction aliases via trigger
CREATE OR REPLACE FUNCTION public.sync_inventory_transaction_fields()
RETURNS TRIGGER AS $$
BEGIN
    NEW.user_id := COALESCE(NEW.user_id, NEW.performed_by);
    NEW.performed_by := COALESCE(NEW.performed_by, NEW.user_id);
    NEW.borrow_request_id := COALESCE(NEW.borrow_request_id, NEW.reference_request_id);
    NEW.reference_request_id := COALESCE(NEW.reference_request_id, NEW.borrow_request_id);

    IF NEW.quantity_delta IS NULL OR NEW.quantity_delta = 0 THEN
        IF NEW.transaction_type IN ('stock_out', 'borrow_issued', 'damaged_loss') THEN
            NEW.quantity_delta := -ABS(NEW.quantity);
        ELSE
            NEW.quantity_delta := ABS(NEW.quantity);
        END IF;
    END IF;

    IF NEW.quantity IS NULL OR NEW.quantity = 0 THEN
        NEW.quantity := ABS(NEW.quantity_delta);
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_transaction_fields ON public.inventory_transactions;
CREATE TRIGGER trg_sync_transaction_fields
BEFORE INSERT OR UPDATE ON public.inventory_transactions
FOR EACH ROW
EXECUTE FUNCTION public.sync_inventory_transaction_fields();

-- Non-zero delta constraint (movements must alter quantity)
ALTER TABLE public.inventory_transactions DROP CONSTRAINT IF EXISTS chk_transaction_delta_non_zero;
ALTER TABLE public.inventory_transactions ADD CONSTRAINT chk_transaction_delta_non_zero
    CHECK (quantity_delta != 0);

-- Sequential Transaction Number trigger
CREATE OR REPLACE FUNCTION public.generate_transaction_number()
RETURNS TRIGGER AS $$
DECLARE
    seq_val INT;
BEGIN
    IF NEW.transaction_number IS NULL OR NEW.transaction_number = '' THEN
        SELECT COALESCE(MAX(SUBSTRING(transaction_number FROM 10)::INTEGER), 0) + 1
        INTO seq_val
        FROM public.inventory_transactions
        WHERE transaction_number LIKE ('TXN-' || TO_CHAR(NOW(), 'YYYY') || '-%');

        NEW.transaction_number := 'TXN-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(seq_val::TEXT, 5, '0');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_transaction_number ON public.inventory_transactions;
CREATE TRIGGER trg_set_transaction_number
BEFORE INSERT ON public.inventory_transactions
FOR EACH ROW
EXECUTE FUNCTION public.generate_transaction_number();

-- Indexes for inventory transactions
CREATE INDEX IF NOT EXISTS idx_transactions_component ON public.inventory_transactions(component_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user ON public.inventory_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON public.inventory_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON public.inventory_transactions(created_at DESC);

-- =====================================================================================
-- 10. ROW LEVEL SECURITY (RLS) POLICIES (Requirement 11)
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

-- Ensure RLS is enabled on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.borrow_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.borrow_request_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES RLS
-- Users can view only their own profile; lab staff/admins/faculty can view all profiles for lab management
DROP POLICY IF EXISTS "profiles_select_auth" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_auth" ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR public.is_staff()
    );

DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self" ON public.profiles
    FOR UPDATE TO authenticated
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;
DROP POLICY IF EXISTS "profiles_admin_manage" ON public.profiles;
CREATE POLICY "profiles_admin_manage" ON public.profiles
    FOR ALL TO authenticated
    USING (public.is_admin());

-- 2. CATEGORIES RLS
DROP POLICY IF EXISTS "categories_select_auth" ON public.categories;
CREATE POLICY "categories_select_auth" ON public.categories
    FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS "categories_modify_staff" ON public.categories;
DROP POLICY IF EXISTS "categories_staff_manage" ON public.categories;
CREATE POLICY "categories_staff_manage" ON public.categories
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant')
        )
    );

-- 3. STORAGE LOCATIONS RLS
DROP POLICY IF EXISTS "locations_select_auth" ON public.storage_locations;
CREATE POLICY "locations_select_auth" ON public.storage_locations
    FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS "locations_modify_staff" ON public.storage_locations;
DROP POLICY IF EXISTS "locations_staff_manage" ON public.storage_locations;
CREATE POLICY "locations_staff_manage" ON public.storage_locations
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant')
        )
    );

-- 4. COMPONENTS RLS
DROP POLICY IF EXISTS "components_select_auth" ON public.components;
CREATE POLICY "components_select_auth" ON public.components
    FOR SELECT TO authenticated
    USING (true);

DROP POLICY IF EXISTS "components_modify_staff" ON public.components;
DROP POLICY IF EXISTS "components_staff_manage" ON public.components;
CREATE POLICY "components_staff_manage" ON public.components
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant')
        )
    );

-- 5. BORROW REQUESTS RLS
DROP POLICY IF EXISTS "borrow_requests_select" ON public.borrow_requests;
DROP POLICY IF EXISTS "borrow_requests_select_auth" ON public.borrow_requests;
CREATE POLICY "borrow_requests_select_auth" ON public.borrow_requests
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid() OR
        student_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant', 'faculty')
        )
    );

DROP POLICY IF EXISTS "borrow_requests_insert_student" ON public.borrow_requests;
CREATE POLICY "borrow_requests_insert_student" ON public.borrow_requests
    FOR INSERT TO authenticated
    WITH CHECK (
        user_id = auth.uid() OR
        student_id = auth.uid()
    );

DROP POLICY IF EXISTS "borrow_requests_update_staff" ON public.borrow_requests;
CREATE POLICY "borrow_requests_update_staff" ON public.borrow_requests
    FOR UPDATE TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant', 'faculty')
        )
    );

-- 6. BORROW REQUEST ITEMS RLS
DROP POLICY IF EXISTS "borrow_request_items_select" ON public.borrow_request_items;
DROP POLICY IF EXISTS "borrow_request_items_select_auth" ON public.borrow_request_items;
CREATE POLICY "borrow_request_items_select_auth" ON public.borrow_request_items
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.borrow_requests r
            WHERE r.id = borrow_request_items.request_id AND (
                r.user_id = auth.uid() OR
                r.student_id = auth.uid() OR
                EXISTS (
                    SELECT 1 FROM public.profiles
                    WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant', 'faculty')
                )
            )
        )
    );

DROP POLICY IF EXISTS "borrow_request_items_insert" ON public.borrow_request_items;
DROP POLICY IF EXISTS "borrow_request_items_insert_owner" ON public.borrow_request_items;
CREATE POLICY "borrow_request_items_insert_owner" ON public.borrow_request_items
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.borrow_requests r
            WHERE r.id = borrow_request_items.request_id AND (
                r.user_id = auth.uid() OR
                r.student_id = auth.uid()
            )
        )
    );

-- 7. INVENTORY TRANSACTIONS RLS
DROP POLICY IF EXISTS "transactions_select_staff" ON public.inventory_transactions;
CREATE POLICY "transactions_select_staff" ON public.inventory_transactions
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant', 'faculty')
        )
    );

DROP POLICY IF EXISTS "transactions_insert_staff" ON public.inventory_transactions;
CREATE POLICY "transactions_insert_staff" ON public.inventory_transactions
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'lab_assistant')
        )
    );

-- 8. AUDIT LOGS RLS
DROP POLICY IF EXISTS "audit_logs_select_admin" ON public.audit_logs;
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'admin'
        )
    );
