-- =============================================================================
-- PHASE 7: ADMINISTRATION, REPORTS, AND AUDIT HISTORY
-- Version: 20261017000000_phase7_admin_reports_audit.sql
--
-- Changes in this migration:
--   1. secure_update_user_role() -- server-side RPC that enforces admin-only
--      role changes, prevents self-demotion, and writes an audit_log entry.
--   2. get_dashboard_metrics()   -- single RPC returning all live dashboard
--      metric counts to avoid N+1 queries from the frontend.
--   3. RLS hardening on audit_logs -- students cannot SELECT; only
--      SECURITY DEFINER functions may write.
--   4. Performance indexes for report queries.
--   5. Trigger: automatically log component create/deactivate to audit_logs.
-- =============================================================================

-- -------------------------------------------------------------------------
-- 1. RLS -- audit_logs
-- -------------------------------------------------------------------------
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_logs_select_admin" ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_select_admin ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_select_staff ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_insert_blocked ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_update_blocked ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_delete_blocked ON public.audit_logs;

-- Staff (admin + lab_assistant) can read audit logs
CREATE POLICY audit_logs_select_staff ON public.audit_logs
    FOR SELECT
    USING (public.is_admin() OR public.is_lab_assistant());

-- Block all direct client writes to audit_logs
-- (Only SECURITY DEFINER functions bypass RLS via service_role context)
CREATE POLICY audit_logs_insert_blocked ON public.audit_logs
    FOR INSERT
    WITH CHECK (false);

-- Block all direct client updates to audit_logs (append-only immutable ledger)
CREATE POLICY audit_logs_update_blocked ON public.audit_logs
    FOR UPDATE
    USING (false);

-- Block all direct client deletes to audit_logs (append-only immutable ledger)
CREATE POLICY audit_logs_delete_blocked ON public.audit_logs
    FOR DELETE
    USING (false);

-- -------------------------------------------------------------------------
-- 2. secure_update_user_role(p_target_user_id UUID, p_new_role TEXT)
--
--    Enforces:
--      * Caller must be admin (via is_admin()).
--      * Caller cannot demote their own admin role.
--      * Writes an immutable audit_log entry before committing.
--    Returns JSONB { success, old_role, new_role, changed }.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.secure_update_user_role(
    p_target_user_id UUID,
    p_new_role       TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_caller_id UUID;
    v_old_role  public.user_role;
    v_new_role  public.user_role;
BEGIN
    v_caller_id := auth.uid();
    IF v_caller_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Forbidden: Only administrators may change user roles.';
    END IF;

    BEGIN
        v_new_role := p_new_role::public.user_role;
    EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'Invalid role value: "%". Permitted: admin, lab_assistant, faculty, student.', p_new_role;
    END;

    IF v_caller_id = p_target_user_id AND v_new_role != 'admin' THEN
        RAISE EXCEPTION 'Forbidden: You cannot revoke your own Administrator role to prevent laboratory lockout.';
    END IF;

    SELECT role INTO v_old_role
    FROM public.profiles
    WHERE id = p_target_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User not found: %', p_target_user_id;
    END IF;

    IF v_old_role = v_new_role THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', true,
            'old_role', v_old_role::text,
            'new_role', v_new_role::text,
            'changed', false
        );
    END IF;

    UPDATE public.profiles
    SET
        role       = v_new_role,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
    WHERE id = p_target_user_id;

    INSERT INTO public.audit_logs (
        table_name, record_id, action, performed_by, old_data, new_data
    ) VALUES (
        'profiles',
        p_target_user_id::text,
        'ROLE_CHANGE',
        v_caller_id,
        pg_catalog.jsonb_build_object(
            'role', v_old_role::text,
            'target_user_id', p_target_user_id::text
        ),
        pg_catalog.jsonb_build_object(
            'role', v_new_role::text,
            'target_user_id', p_target_user_id::text,
            'changed_by', v_caller_id::text,
            'timestamp', pg_catalog.timezone('utc', pg_catalog.now())
        )
    );

    RETURN pg_catalog.jsonb_build_object(
        'success',  true,
        'old_role', v_old_role::text,
        'new_role', v_new_role::text,
        'changed',  true
    );
END;
$$;

ALTER FUNCTION public.secure_update_user_role(UUID, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.secure_update_user_role(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.secure_update_user_role(UUID, TEXT) TO authenticated;

COMMENT ON FUNCTION public.secure_update_user_role(UUID, TEXT) IS
    'Secure admin-only role assignment with audit logging. Phase 7 - TinkerTrack.';

-- -------------------------------------------------------------------------
-- 3. get_dashboard_metrics()
--
--    Metric definitions:
--      active_component_types : COUNT(components WHERE is_active = true)
--      total_physical_units   : SUM(quantity_on_hand) for active components
--      total_available_units  : SUM(available_quantity) for active components
--      total_reserved_units   : SUM(quantity_reserved) for active components
--      low_stock_count        : COUNT(active components where 0 < available_qty <= min_threshold)
--      out_of_stock_count     : COUNT(active components where available_qty <= 0)
--      pending_requests       : COUNT(borrow_requests WHERE status = pending)
--      issued_items           : COUNT(borrow_requests WHERE status IN (issued, partially_returned))
--      overdue_items          : COUNT(issued/partial WHERE required_date < today)
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_dashboard_metrics()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_comp_metrics  RECORD;
    v_pending       BIGINT := 0;
    v_issued        BIGINT := 0;
    v_overdue       BIGINT := 0;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;

    IF NOT (public.is_admin() OR public.is_lab_assistant() OR public.is_faculty()) THEN
        RAISE EXCEPTION 'Forbidden: Dashboard metrics are available to staff members only.';
    END IF;

    SELECT
        COUNT(*) FILTER (WHERE is_active = true)                                                         AS active_types,
        COALESCE(SUM(quantity_on_hand)   FILTER (WHERE is_active = true), 0)                            AS total_physical,
        COALESCE(SUM(available_quantity) FILTER (WHERE is_active = true), 0)                            AS total_available,
        COALESCE(SUM(quantity_reserved)  FILTER (WHERE is_active = true), 0)                            AS total_reserved,
        COUNT(*) FILTER (WHERE is_active = true AND available_quantity > 0
                           AND available_quantity <= min_threshold)                                       AS low_stock,
        COUNT(*) FILTER (WHERE is_active = true AND available_quantity <= 0)                             AS out_of_stock
    INTO v_comp_metrics
    FROM public.components;

    SELECT COUNT(*) INTO v_pending
    FROM public.borrow_requests WHERE status = 'pending';

    SELECT COUNT(*) INTO v_issued
    FROM public.borrow_requests WHERE status IN ('issued', 'partially_returned');

    SELECT COUNT(*) INTO v_overdue
    FROM public.borrow_requests
    WHERE status IN ('issued', 'partially_returned')
      AND COALESCE(required_date, expected_return_date)::date < CURRENT_DATE;

    RETURN pg_catalog.jsonb_build_object(
        'active_component_types', v_comp_metrics.active_types,
        'total_physical_units',   v_comp_metrics.total_physical,
        'total_available_units',  v_comp_metrics.total_available,
        'total_reserved_units',   v_comp_metrics.total_reserved,
        'low_stock_count',        v_comp_metrics.low_stock,
        'out_of_stock_count',     v_comp_metrics.out_of_stock,
        'pending_requests',       v_pending,
        'issued_items',           v_issued,
        'overdue_items',          v_overdue,
        'generated_at',           pg_catalog.timezone('utc', pg_catalog.now())
    );
END;
$$;

ALTER FUNCTION public.get_dashboard_metrics() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_dashboard_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_dashboard_metrics() TO authenticated;

COMMENT ON FUNCTION public.get_dashboard_metrics() IS
    'Returns live laboratory dashboard metrics in a single JSONB scan.
     Accessible to staff (admin, lab_assistant, faculty). Phase 7 - TinkerTrack.';

-- -------------------------------------------------------------------------
-- 4. Performance indexes for report queries
-- -------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_components_category_active
    ON public.components (category_id, is_active);

CREATE INDEX IF NOT EXISTS idx_components_low_stock
    ON public.components (is_active, available_quantity, min_threshold);

CREATE INDEX IF NOT EXISTS idx_inventory_transactions_created_at
    ON public.inventory_transactions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inventory_transactions_type_created
    ON public.inventory_transactions (transaction_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
    ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_table_action
    ON public.audit_logs (table_name, action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_borrow_requests_overdue
    ON public.borrow_requests (status, required_date)
    WHERE status IN ('issued', 'partially_returned');

-- -------------------------------------------------------------------------
-- 5. Trigger: audit component creation and is_active changes
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_audit_component_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.audit_logs (table_name, record_id, action, performed_by, new_data)
        VALUES (
            'components', NEW.id::text, 'COMPONENT_CREATED', auth.uid(),
            pg_catalog.jsonb_build_object(
                'sku', NEW.sku, 'name', NEW.name,
                'is_active', NEW.is_active, 'total_quantity', NEW.total_quantity
            )
        );
    ELSIF TG_OP = 'UPDATE' AND OLD.is_active IS DISTINCT FROM NEW.is_active THEN
        INSERT INTO public.audit_logs (table_name, record_id, action, performed_by, old_data, new_data)
        VALUES (
            'components', NEW.id::text,
            CASE WHEN NEW.is_active THEN 'COMPONENT_ACTIVATED' ELSE 'COMPONENT_DEACTIVATED' END,
            auth.uid(),
            pg_catalog.jsonb_build_object('is_active', OLD.is_active, 'sku', OLD.sku, 'name', OLD.name),
            pg_catalog.jsonb_build_object('is_active', NEW.is_active, 'sku', NEW.sku, 'name', NEW.name)
        );
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS audit_component_changes ON public.components;
CREATE TRIGGER audit_component_changes
    AFTER INSERT OR UPDATE ON public.components
    FOR EACH ROW EXECUTE FUNCTION public.trg_audit_component_changes();

ALTER FUNCTION public.trg_audit_component_changes() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.trg_audit_component_changes() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trg_audit_component_changes() TO authenticated;

