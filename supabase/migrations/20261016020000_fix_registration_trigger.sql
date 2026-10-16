-- =====================================================================================
-- TinkerTrack Database Migration: Fix Registration Trigger & Syntactic Expressions
-- Migration Version: 20261016020000
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description:
--   1. Fixes the runtime exception ("Database error saving new user") by replacing
--      incorrect schema-qualified function calls (schema-qualified NULLIF, COALESCE)
--      with standard PostgreSQL SQL special constructs (COALESCE, NULLIF).
--   2. Preserves schema-qualification on genuine functions (pg_catalog.btrim, pg_catalog.split_part).
--   3. Preserves SECURITY DEFINER and SET search_path = ''.
--   4. Grants required execution and schema privileges to supabase_auth_admin.
--   5. Fixes NULLIF usage in inventory procedures (record_stock_receipt, adjust_stock).
--   6. Introduces access_requests table with RLS for Faculty and Lab Assistant portals.
-- =====================================================================================

-- =====================================================================================
-- 1. DATABASE PRIVILEGES & SECURITY DEFINER OWNERSHIP
-- =====================================================================================
-- In PostgreSQL, functions declared as SECURITY DEFINER execute with the privileges
-- of their OWNER (postgres). Direct table write grants on public.profiles to internal
-- roles (such as supabase_auth_admin) are unnecessary and represent an over-privileged
-- attack surface. supabase_auth_admin only requires USAGE on public and EXECUTE on
-- the trigger functions.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
        GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
        -- Explicitly revoke direct table write grants: profile mutations must route strictly via SECURITY DEFINER logic
        REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM supabase_auth_admin;
    END IF;
END $$;

-- =====================================================================================
-- 2. CORRECTED AUTOMATIC USER PROVISIONING TRIGGER (Fix for schema-qualified NULLIF)
-- =====================================================================================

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

    -- Insert profile defaulting strictly to 'student' role.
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
        'student'::public.user_role,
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

    RETURN NEW;
END;
$$;

-- Ensure function ownership and execution privileges
ALTER FUNCTION public.handle_new_user() OWNER TO postgres;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
        GRANT EXECUTE ON FUNCTION public.handle_new_user() TO supabase_auth_admin;
        GRANT EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() TO supabase_auth_admin;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        GRANT USAGE ON SCHEMA public TO service_role;
        GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
        GRANT EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() TO service_role;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres') THEN
        GRANT EXECUTE ON FUNCTION public.handle_new_user() TO postgres;
        GRANT EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() TO postgres;
    END IF;
END $$;

-- Reattach trigger if auth schema exists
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
-- 3. SYNTACTIC CORRECTIONS FOR INVENTORY PROCEDURES (Remove schema-qualified NULLIF)
-- =====================================================================================

CREATE OR REPLACE FUNCTION public.record_stock_receipt(
    p_component_id UUID,
    p_quantity INTEGER,
    p_reference TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_comp RECORD;
    v_prev_qty INT;
    v_new_qty INT;
    v_full_notes TEXT;
    v_txn_id UUID;
    v_txn_number TEXT;
BEGIN
    -- 1. Authoritative caller authentication check
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required to record stock movements.';
    END IF;

    -- 2. Authoritative role evaluation (Strictly Admin and Lab Assistant)
    IF NOT (public.is_admin() OR public.is_lab_assistant()) THEN
        RAISE EXCEPTION 'Unauthorized: Only laboratory administrators and assistants can record stock receipts.';
    END IF;

    -- 3. Input validation
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RAISE EXCEPTION 'Validation Error: Stock receipt quantity must be a positive integer greater than zero.';
    END IF;

    IF p_component_id IS NULL THEN
        RAISE EXCEPTION 'Validation Error: Component identifier must be specified.';
    END IF;

    -- 4. Concurrency control: Lock the component row for write
    SELECT * INTO v_comp
    FROM public.components
    WHERE id = p_component_id
    FOR UPDATE;

    IF v_comp.id IS NULL THEN
        RAISE EXCEPTION 'Validation Error: Component with ID "%" was not found in the laboratory catalog.', p_component_id;
    END IF;

    -- 5. Calculate new physical stock
    v_prev_qty := v_comp.quantity_on_hand;
    v_new_qty := v_prev_qty + p_quantity;

    -- 6. Apply stock update (triggers trg_sync_component_quantities to maintain available & total)
    UPDATE public.components
    SET quantity_on_hand = v_new_qty,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
    WHERE id = p_component_id;

    -- 7. Compose transaction audit notes using standard NULLIF
    v_full_notes := pg_catalog.concat_ws(' | ',
        CASE 
            WHEN p_reference IS NOT NULL AND pg_catalog.btrim(p_reference) != '' 
            THEN 'Ref: ' || pg_catalog.btrim(p_reference) 
            ELSE NULL 
        END,
        NULLIF(pg_catalog.btrim(p_notes), '')
    );

    IF v_full_notes IS NULL OR v_full_notes = '' THEN
        v_full_notes := 'Hardware inventory stock receipt recorded';
    END IF;

    -- 8. Insert transactional ledger record
    INSERT INTO public.inventory_transactions (
        component_id,
        user_id,
        performed_by,
        transaction_type,
        quantity_delta,
        quantity,
        previous_quantity,
        new_quantity,
        notes
    ) VALUES (
        p_component_id,
        auth.uid(),
        auth.uid(),
        'stock_in'::public.transaction_type,
        p_quantity,
        p_quantity,
        v_prev_qty,
        v_new_qty,
        v_full_notes
    ) RETURNING id, transaction_number INTO v_txn_id, v_txn_number;

    -- 9. Return structured confirmation
    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'transaction_id', v_txn_id,
        'transaction_number', v_txn_number,
        'component_id', p_component_id,
        'previous_quantity', v_prev_qty,
        'new_quantity', v_new_qty,
        'quantity_delta', p_quantity,
        'transaction_type', 'stock_in'
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.adjust_stock(
    p_component_id UUID,
    p_adjustment_quantity INTEGER,
    p_reason TEXT,
    p_notes TEXT DEFAULT NULL,
    p_transaction_type TEXT DEFAULT 'audit_adjustment'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_comp RECORD;
    v_prev_qty INT;
    v_new_qty INT;
    v_adjustment_delta INT;
    v_clean_reason TEXT;
    v_full_notes TEXT;
    v_txn_type public.transaction_type;
    v_txn_id UUID;
    v_txn_number TEXT;
BEGIN
    -- 1. Authoritative caller authentication check
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required to execute inventory adjustments.';
    END IF;

    -- 2. Authoritative role evaluation (Strictly Admin and Lab Assistant)
    IF NOT (public.is_admin() OR public.is_lab_assistant()) THEN
        RAISE EXCEPTION 'Unauthorized: Only laboratory administrators and assistants can adjust inventory stock.';
    END IF;

    -- 3. Input validation
    IF p_component_id IS NULL THEN
        RAISE EXCEPTION 'Validation Error: Component identifier must be specified.';
    END IF;

    -- 4. Validate delta quantity
    IF p_adjustment_quantity IS NULL OR p_adjustment_quantity = 0 THEN
        RAISE EXCEPTION 'Validation Error: Stock adjustment quantity must be non-zero.';
    END IF;

    -- 5. Validate mandatory justification reason using standard COALESCE
    v_clean_reason := pg_catalog.btrim(COALESCE(p_reason, ''));
    IF v_clean_reason = '' THEN
        RAISE EXCEPTION 'Validation Error: A justified reason must be provided for laboratory inventory adjustment.';
    END IF;

    -- 6. Validate transaction type
    IF p_transaction_type IS NULL OR p_transaction_type NOT IN ('audit_adjustment', 'stock_in', 'stock_out', 'damaged_loss') THEN
        RAISE EXCEPTION 'Validation Error: Invalid transaction type "%". Permitted types: audit_adjustment, stock_in, stock_out, damaged_loss.', p_transaction_type;
    END IF;
    v_txn_type := p_transaction_type::public.transaction_type;

    -- 7. Normalize delta for directional transaction types
    IF p_transaction_type = 'stock_in' AND p_adjustment_quantity < 0 THEN
        RAISE EXCEPTION 'Validation Error: stock_in adjustment quantity cannot be negative.';
    END IF;

    IF p_transaction_type IN ('stock_out', 'damaged_loss') AND p_adjustment_quantity > 0 THEN
        v_adjustment_delta := -p_adjustment_quantity;
    ELSE
        v_adjustment_delta := p_adjustment_quantity;
    END IF;

    -- 8. Concurrency control: Lock the component row for write
    SELECT * INTO v_comp
    FROM public.components
    WHERE id = p_component_id
    FOR UPDATE;

    IF v_comp.id IS NULL THEN
        RAISE EXCEPTION 'Validation Error: Component with ID "%" was not found in the laboratory catalog.', p_component_id;
    END IF;

    -- 9. Calculate new physical stock level
    v_prev_qty := v_comp.quantity_on_hand;
    v_new_qty := v_prev_qty + v_adjustment_delta;

    -- 10. Enforce non-negative stock invariant
    IF v_new_qty < 0 THEN
        RAISE EXCEPTION 'Stock Adjustment Error: Adjustment would result in negative physical stock (Current: %, Delta: %, Result: %).',
            v_prev_qty, v_adjustment_delta, v_new_qty;
    END IF;

    -- 11. Enforce reserved stock invariant
    IF v_new_qty < v_comp.quantity_reserved THEN
        RAISE EXCEPTION 'Stock Adjustment Error: New physical stock (%) cannot be less than currently reserved loan stock (%).',
            v_new_qty, v_comp.quantity_reserved;
    END IF;

    -- 12. Update component stock
    UPDATE public.components
    SET quantity_on_hand = v_new_qty,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
    WHERE id = p_component_id;

    -- 13. Compose transaction audit notes using standard NULLIF
    v_full_notes := pg_catalog.concat_ws(' - ',
        'Reason: ' || v_clean_reason,
        NULLIF(pg_catalog.btrim(p_notes), '')
    );

    -- 14. Insert transactional ledger record
    INSERT INTO public.inventory_transactions (
        component_id,
        user_id,
        performed_by,
        transaction_type,
        quantity_delta,
        quantity,
        previous_quantity,
        new_quantity,
        notes
    ) VALUES (
        p_component_id,
        auth.uid(),
        auth.uid(),
        v_txn_type,
        v_adjustment_delta,
        pg_catalog.abs(v_adjustment_delta),
        v_prev_qty,
        v_new_qty,
        v_full_notes
    ) RETURNING id, transaction_number INTO v_txn_id, v_txn_number;

    -- 15. Return structured confirmation
    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'transaction_id', v_txn_id,
        'transaction_number', v_txn_number,
        'component_id', p_component_id,
        'previous_quantity', v_prev_qty,
        'new_quantity', v_new_qty,
        'quantity_delta', v_adjustment_delta,
        'transaction_type', v_txn_type::TEXT
    );
END;
$$;

-- =====================================================================================
-- 4. ACCESS REQUESTS TABLE (Support for Faculty and Lab Assistant Portals)
-- =====================================================================================

CREATE TABLE IF NOT EXISTS public.access_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    requested_role public.user_role NOT NULL,
    department TEXT,
    staff_or_employee_id TEXT,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    admin_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT chk_access_requested_role CHECK (requested_role IN ('faculty', 'lab_assistant'))
);

CREATE INDEX IF NOT EXISTS idx_access_requests_status ON public.access_requests(status);
CREATE INDEX IF NOT EXISTS idx_access_requests_email ON public.access_requests(email);
CREATE INDEX IF NOT EXISTS idx_access_requests_created_at ON public.access_requests(created_at DESC);

DROP TRIGGER IF EXISTS trg_access_requests_updated_at ON public.access_requests;
CREATE TRIGGER trg_access_requests_updated_at
BEFORE UPDATE ON public.access_requests
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "access_requests_insert_public" ON public.access_requests;
CREATE POLICY "access_requests_insert_public" ON public.access_requests
    FOR INSERT TO anon, authenticated
    WITH CHECK (
        requested_role IN ('faculty', 'lab_assistant')
        AND length(pg_catalog.btrim(full_name)) > 0
        AND length(pg_catalog.btrim(email)) > 3
        AND length(pg_catalog.btrim(reason)) > 0
        AND status = 'pending'
    );

DROP POLICY IF EXISTS "access_requests_select_admin" ON public.access_requests;
CREATE POLICY "access_requests_select_admin" ON public.access_requests
    FOR SELECT TO authenticated
    USING (public.is_admin());

DROP POLICY IF EXISTS "access_requests_update_admin" ON public.access_requests;
CREATE POLICY "access_requests_update_admin" ON public.access_requests
    FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "access_requests_delete_admin" ON public.access_requests;
CREATE POLICY "access_requests_delete_admin" ON public.access_requests
    FOR DELETE TO authenticated
    USING (public.is_admin());

-- Revoke default table access from public, anon, and authenticated
REVOKE ALL ON public.access_requests FROM PUBLIC, anon, authenticated;

-- Public submission allowed for anon and authenticated users (constrained by RLS to pending faculty/lab_assistant requests)
GRANT INSERT ON public.access_requests TO anon, authenticated;

-- Administrative lifecycle actions (governed by RLS policies that enforce public.is_admin())
GRANT SELECT, UPDATE, DELETE ON public.access_requests TO authenticated;

-- =====================================================================================
-- 5. ACCESS REQUEST APPROVAL & ROLE ELEVATION (Admin Exclusive)
-- =====================================================================================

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

    -- 3. Update request status to approved
    UPDATE public.access_requests
    SET status = 'approved',
        reviewed_by = auth.uid(),
        reviewed_at = pg_catalog.timezone('utc', pg_catalog.now()),
        admin_notes = p_admin_notes,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
    WHERE id = p_request_id;

    -- 4. If a matching profile exists by email, upgrade their role to the approved role
    SELECT id INTO v_target_user_id
    FROM public.profiles
    WHERE lower(email) = lower(v_req.email);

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

CREATE OR REPLACE FUNCTION public.reject_access_request(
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
BEGIN
    -- 1. Ensure caller is authenticated administrator
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Unauthorized: Only laboratory administrators can reject access requests.';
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
        RAISE EXCEPTION 'Access request is already % and cannot be updated.', v_req.status;
    END IF;

    -- 3. Update request status to rejected
    UPDATE public.access_requests
    SET status = 'rejected',
        reviewed_by = auth.uid(),
        reviewed_at = pg_catalog.timezone('utc', pg_catalog.now()),
        admin_notes = p_admin_notes,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
    WHERE id = p_request_id;

    RETURN pg_catalog.jsonb_build_object(
        'success', true,
        'request_id', p_request_id,
        'status', 'rejected'
    );
END;
$$;

ALTER FUNCTION public.approve_access_request(UUID, TEXT) OWNER TO postgres;
ALTER FUNCTION public.reject_access_request(UUID, TEXT) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.approve_access_request(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_access_request(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.reject_access_request(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_access_request(UUID, TEXT) TO authenticated;

