-- =============================================================================
-- PHASE 6: BORROWING REQUEST WORKFLOW
-- Version: 20261016020000_phase6_borrowing_workflow.sql
--
-- Changes in this migration:
--   1. Fix issue_borrow_request: previous_quantity/new_quantity bug (both were
--      set to available_quantity; previous should be pre-issuance, new post).
--      Also adds user_id and quantity_delta to the transaction INSERT.
--   2. Replace approve_borrow_request to exclude faculty from approver role
--      (matches Phase 3 RLS which restricts UPDATE to admin/lab_assistant only).
--   3. Add reject_borrow_request: new SECURITY DEFINER RPC with strict
--      search_path = '' hardening, releases reserved stock on rejection.
--   4. Add partial_return_borrow_request: allows returning a subset of issued
--      items, sets status to 'partially_returned' if items remain outstanding.
--   5. Performance index on borrow_requests.status for queue queries.
-- =============================================================================

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. FIX: approve_borrow_request
--    • Tighten search_path to '' (Phase 3 standard)
--    • Remove faculty from approver role (matches Phase 3 RLS)
--    • Also updates quantity_on_hand mirror columns via the sync trigger
-- ─────────────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.approve_borrow_request(UUID, UUID, TEXT);
CREATE OR REPLACE FUNCTION public.approve_borrow_request(
    p_request_id UUID,
    p_approver_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item  RECORD;
    v_comp  RECORD;
    v_req   RECORD;
BEGIN
    -- Anti-spoofing: caller must be the approver
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;
    IF auth.uid() != p_approver_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller identity does not match approver ID.';
    END IF;

    -- Role check: admin or lab_assistant only (faculty excluded per Phase 3 RLS)
    IF NOT (public.is_admin() OR public.is_lab_assistant()) THEN
        RAISE EXCEPTION 'Unauthorized: Only laboratory administrators and assistants can approve requests.';
    END IF;

    -- Fetch and lock the request row
    SELECT * INTO v_req
    FROM public.borrow_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found: %', p_request_id;
    END IF;

    IF v_req.status != 'pending' THEN
        RAISE EXCEPTION 'Invalid transition: Request % is currently "%" and cannot be approved. Only pending requests can be approved.',
            v_req.request_number, v_req.status;
    END IF;

    -- Process each line item atomically
    FOR v_item IN
        SELECT * FROM public.borrow_request_items
        WHERE request_id = p_request_id
        FOR UPDATE
    LOOP
        SELECT * INTO v_comp
        FROM public.components
        WHERE id = v_item.component_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Component % not found.', v_item.component_id;
        END IF;

        IF NOT v_comp.is_active THEN
            RAISE EXCEPTION 'Component "%" (SKU: %) is inactive and cannot be reserved.',
                v_comp.name, v_comp.sku;
        END IF;

        IF v_comp.available_quantity < v_item.quantity_requested THEN
            RAISE EXCEPTION 'Insufficient stock for component "%" (SKU: %). Requested: %, Available: %',
                v_comp.name, v_comp.sku, v_item.quantity_requested, v_comp.available_quantity;
        END IF;

        -- Shift from available to reserved
        UPDATE public.components
        SET
            quantity_reserved  = quantity_reserved  + v_item.quantity_requested,
            available_quantity = available_quantity - v_item.quantity_requested,
            -- Keep legacy alias columns in sync (sync trigger covers INSERT/UPDATE)
            reserved_quantity  = reserved_quantity  + v_item.quantity_requested,
            updated_at         = timezone('utc', now())
        WHERE id = v_item.component_id;

        -- Approve item at requested quantity
        UPDATE public.borrow_request_items
        SET
            quantity_approved = v_item.quantity_requested,
            status            = 'approved',
            updated_at        = timezone('utc', now())
        WHERE id = v_item.id;

        -- Log reservation transaction
        INSERT INTO public.inventory_transactions (
            component_id,
            user_id,
            performed_by,
            transaction_type,
            quantity_delta,
            quantity,
            previous_quantity,
            new_quantity,
            borrow_request_id,
            reference_request_id,
            notes
        ) VALUES (
            v_item.component_id,
            p_approver_id,
            p_approver_id,
            'borrow_reserved',
            -v_item.quantity_requested,
            v_item.quantity_requested,
            v_comp.available_quantity,
            v_comp.available_quantity - v_item.quantity_requested,
            p_request_id,
            p_request_id,
            COALESCE(p_notes, 'Stock reserved on approval of ' || v_req.request_number)
        );
    END LOOP;

    -- Mark request as approved
    UPDATE public.borrow_requests
    SET
        status      = 'approved',
        approved_by = p_approver_id,
        reviewed_by = p_approver_id,
        approved_at = timezone('utc', now()),
        reviewed_at = timezone('utc', now()),
        notes       = COALESCE(p_notes, notes),
        review_notes = COALESCE(p_notes, review_notes),
        updated_at  = timezone('utc', now())
    WHERE id = p_request_id;

    RETURN jsonb_build_object(
        'success',         true,
        'request_id',      p_request_id,
        'request_number',  v_req.request_number,
        'new_status',      'approved'
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.approve_borrow_request(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_borrow_request(UUID, UUID, TEXT) TO authenticated;


-- ─────────────────────────────────────────────────────────────────────────────
-- 2. FIX: issue_borrow_request
--    • Tighten search_path to ''
--    • Fix previous_quantity/new_quantity (were both available_quantity)
--    • Add user_id and quantity_delta to transaction INSERT
--    • Verify request is 'approved' before issuing
-- ─────────────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.issue_borrow_request(UUID, UUID, TEXT);
CREATE OR REPLACE FUNCTION public.issue_borrow_request(
    p_request_id UUID,
    p_issuer_id  UUID,
    p_notes      TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item RECORD;
    v_comp RECORD;
    v_req  RECORD;
    v_prev_qty INTEGER;
    v_new_qty  INTEGER;
BEGIN
    -- Anti-spoofing
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;
    IF auth.uid() != p_issuer_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller identity does not match issuer ID.';
    END IF;

    -- Role: admin or lab_assistant only
    IF NOT public.is_admin() AND NOT public.is_lab_assistant() THEN
        RAISE EXCEPTION 'Unauthorized: Only laboratory administrators and assistants can issue hardware.';
    END IF;

    -- Fetch and lock request
    SELECT * INTO v_req
    FROM public.borrow_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found: %', p_request_id;
    END IF;

    IF v_req.status != 'approved' THEN
        RAISE EXCEPTION 'Invalid transition: Request % is currently "%" and cannot be issued. Only approved requests can be issued.',
            v_req.request_number, v_req.status;
    END IF;

    -- Process each item
    FOR v_item IN
        SELECT * FROM public.borrow_request_items
        WHERE request_id = p_request_id
        FOR UPDATE
    LOOP
        IF v_item.quantity_approved = 0 THEN
            CONTINUE; -- skip items with zero approved quantity
        END IF;

        SELECT * INTO v_comp
        FROM public.components
        WHERE id = v_item.component_id
        FOR UPDATE;

        -- Validate: reserved quantity must cover approved amount
        IF v_comp.quantity_reserved < v_item.quantity_approved THEN
            RAISE EXCEPTION 'Stock integrity error: Reserved quantity for "%" is % but approved amount is %.',
                v_comp.name, v_comp.quantity_reserved, v_item.quantity_approved;
        END IF;

        -- Capture pre-issuance state for the transaction log
        v_prev_qty := v_comp.quantity_on_hand;
        v_new_qty  := v_comp.quantity_on_hand - v_item.quantity_approved;

        -- Deduct from physical (on_hand) and reserved
        UPDATE public.components
        SET
            quantity_on_hand  = quantity_on_hand  - v_item.quantity_approved,
            quantity_reserved = quantity_reserved - v_item.quantity_approved,
            -- Legacy alias columns (sync trigger keeps them consistent)
            total_quantity    = total_quantity    - v_item.quantity_approved,
            reserved_quantity = reserved_quantity - v_item.quantity_approved,
            updated_at        = timezone('utc', now())
        WHERE id = v_item.component_id;

        -- Mark item as issued
        UPDATE public.borrow_request_items
        SET
            quantity_issued = v_item.quantity_approved,
            status          = 'issued',
            updated_at      = timezone('utc', now())
        WHERE id = v_item.id;

        -- Log issuance transaction (fixed previous/new quantities)
        INSERT INTO public.inventory_transactions (
            component_id,
            user_id,
            performed_by,
            transaction_type,
            quantity_delta,
            quantity,
            previous_quantity,
            new_quantity,
            borrow_request_id,
            reference_request_id,
            notes
        ) VALUES (
            v_item.component_id,
            p_issuer_id,
            p_issuer_id,
            'borrow_issued',
            -v_item.quantity_approved,
            v_item.quantity_approved,
            v_prev_qty,
            v_new_qty,
            p_request_id,
            p_request_id,
            COALESCE(p_notes, 'Hardware issued against ' || v_req.request_number)
        );
    END LOOP;

    -- Mark request as issued
    UPDATE public.borrow_requests
    SET
        status     = 'issued',
        notes      = COALESCE(p_notes, notes),
        updated_at = timezone('utc', now())
    WHERE id = p_request_id;

    RETURN jsonb_build_object(
        'success',        true,
        'request_id',     p_request_id,
        'request_number', v_req.request_number,
        'new_status',     'issued'
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.issue_borrow_request(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_borrow_request(UUID, UUID, TEXT) TO authenticated;


-- ─────────────────────────────────────────────────────────────────────────────
-- 3. FIX: return_borrow_request (full return)
--    • Tighten search_path to ''
--    • Verify request is 'issued' or 'partially_returned'
--    • Add user_id and quantity_delta to transaction INSERT
-- ─────────────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.return_borrow_request(UUID, UUID, TEXT);
CREATE OR REPLACE FUNCTION public.return_borrow_request(
    p_request_id  UUID,
    p_receiver_id UUID,
    p_notes       TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item     RECORD;
    v_comp     RECORD;
    v_req      RECORD;
    v_prev_qty INTEGER;
    v_new_qty  INTEGER;
    v_return_qty INTEGER;
BEGIN
    -- Anti-spoofing
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;
    IF auth.uid() != p_receiver_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller identity does not match receiver ID.';
    END IF;

    -- Role: admin or lab_assistant only
    IF NOT public.is_admin() AND NOT public.is_lab_assistant() THEN
        RAISE EXCEPTION 'Unauthorized: Only laboratory administrators and assistants can receive returned hardware.';
    END IF;

    -- Fetch and lock request
    SELECT * INTO v_req
    FROM public.borrow_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found: %', p_request_id;
    END IF;

    IF v_req.status NOT IN ('issued', 'partially_returned') THEN
        RAISE EXCEPTION 'Invalid transition: Request % is currently "%" and cannot be returned. Only issued or partially_returned requests can be returned.',
            v_req.request_number, v_req.status;
    END IF;

    -- Process each item — return all outstanding (issued minus already returned)
    FOR v_item IN
        SELECT * FROM public.borrow_request_items
        WHERE request_id = p_request_id
        FOR UPDATE
    LOOP
        v_return_qty := v_item.quantity_issued - v_item.quantity_returned;
        IF v_return_qty <= 0 THEN
            CONTINUE; -- nothing outstanding for this item
        END IF;

        SELECT * INTO v_comp
        FROM public.components
        WHERE id = v_item.component_id
        FOR UPDATE;

        v_prev_qty := v_comp.quantity_on_hand;
        v_new_qty  := v_comp.quantity_on_hand + v_return_qty;

        -- Restore physical stock
        UPDATE public.components
        SET
            quantity_on_hand = quantity_on_hand + v_return_qty,
            total_quantity   = total_quantity   + v_return_qty,
            -- available_quantity is derived: on_hand - reserved; sync trigger recalculates
            available_quantity = available_quantity + v_return_qty,
            updated_at       = timezone('utc', now())
        WHERE id = v_item.component_id;

        -- Mark item as fully returned
        UPDATE public.borrow_request_items
        SET
            quantity_returned = v_item.quantity_issued,
            status            = 'returned',
            updated_at        = timezone('utc', now())
        WHERE id = v_item.id;

        -- Log return transaction
        INSERT INTO public.inventory_transactions (
            component_id,
            user_id,
            performed_by,
            transaction_type,
            quantity_delta,
            quantity,
            previous_quantity,
            new_quantity,
            borrow_request_id,
            reference_request_id,
            notes
        ) VALUES (
            v_item.component_id,
            p_receiver_id,
            p_receiver_id,
            'borrow_returned',
            v_return_qty,
            v_return_qty,
            v_prev_qty,
            v_new_qty,
            p_request_id,
            p_request_id,
            COALESCE(p_notes, 'Hardware returned — ' || v_req.request_number)
        );
    END LOOP;

    -- Mark request as fully returned
    UPDATE public.borrow_requests
    SET
        status            = 'returned',
        actual_return_date = timezone('utc', now()),
        notes             = COALESCE(p_notes, notes),
        updated_at        = timezone('utc', now())
    WHERE id = p_request_id;

    RETURN jsonb_build_object(
        'success',        true,
        'request_id',     p_request_id,
        'request_number', v_req.request_number,
        'new_status',     'returned'
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.return_borrow_request(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.return_borrow_request(UUID, UUID, TEXT) TO authenticated;


-- ─────────────────────────────────────────────────────────────────────────────
-- 4. NEW: reject_borrow_request
--    Releases any reserved stock if the request was in 'approved' state.
--    Can reject 'pending' or 'approved' requests only.
-- ─────────────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.reject_borrow_request(UUID, UUID, TEXT);
CREATE OR REPLACE FUNCTION public.reject_borrow_request(
    p_request_id UUID,
    p_rejector_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item RECORD;
    v_comp RECORD;
    v_req  RECORD;
BEGIN
    -- Anti-spoofing
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;
    IF auth.uid() != p_rejector_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller identity does not match rejector ID.';
    END IF;

    -- Role: admin or lab_assistant only
    IF NOT public.is_admin() AND NOT public.is_lab_assistant() THEN
        RAISE EXCEPTION 'Unauthorized: Only laboratory administrators and assistants can reject requests.';
    END IF;

    -- Fetch and lock the request
    SELECT * INTO v_req
    FROM public.borrow_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found: %', p_request_id;
    END IF;

    IF v_req.status NOT IN ('pending', 'approved') THEN
        RAISE EXCEPTION 'Invalid transition: Request % is currently "%" and cannot be rejected. Only pending or approved requests can be rejected.',
            v_req.request_number, v_req.status;
    END IF;

    -- If the request was already approved, release reserved stock
    IF v_req.status = 'approved' THEN
        FOR v_item IN
            SELECT * FROM public.borrow_request_items
            WHERE request_id = p_request_id
            FOR UPDATE
        LOOP
            IF v_item.quantity_approved > 0 THEN
                SELECT * INTO v_comp
                FROM public.components
                WHERE id = v_item.component_id
                FOR UPDATE;

                -- Release the reservation back to available
                UPDATE public.components
                SET
                    quantity_reserved  = GREATEST(0, quantity_reserved  - v_item.quantity_approved),
                    available_quantity = available_quantity + v_item.quantity_approved,
                    reserved_quantity  = GREATEST(0, reserved_quantity  - v_item.quantity_approved),
                    updated_at         = timezone('utc', now())
                WHERE id = v_item.component_id;

                -- Log the release as an audit_adjustment
                INSERT INTO public.inventory_transactions (
                    component_id,
                    user_id,
                    performed_by,
                    transaction_type,
                    quantity_delta,
                    quantity,
                    previous_quantity,
                    new_quantity,
                    borrow_request_id,
                    reference_request_id,
                    notes
                ) VALUES (
                    v_item.component_id,
                    p_rejector_id,
                    p_rejector_id,
                    'audit_adjustment',
                    v_item.quantity_approved,
                    v_item.quantity_approved,
                    v_comp.available_quantity,
                    v_comp.available_quantity + v_item.quantity_approved,
                    p_request_id,
                    p_request_id,
                    'Reservation released: request ' || v_req.request_number || ' rejected'
                );
            END IF;

            -- Reset item
            UPDATE public.borrow_request_items
            SET
                quantity_approved = 0,
                status            = 'rejected',
                updated_at        = timezone('utc', now())
            WHERE id = v_item.id;
        END LOOP;
    ELSE
        -- Pending: just mark items as rejected
        UPDATE public.borrow_request_items
        SET
            status     = 'rejected',
            updated_at = timezone('utc', now())
        WHERE request_id = p_request_id;
    END IF;

    -- Mark request as rejected
    UPDATE public.borrow_requests
    SET
        status       = 'rejected',
        reviewed_by  = p_rejector_id,
        approved_by  = p_rejector_id,
        reviewed_at  = timezone('utc', now()),
        approved_at  = timezone('utc', now()),
        notes        = COALESCE(p_reason, notes),
        review_notes = COALESCE(p_reason, review_notes),
        updated_at   = timezone('utc', now())
    WHERE id = p_request_id;

    RETURN jsonb_build_object(
        'success',        true,
        'request_id',     p_request_id,
        'request_number', v_req.request_number,
        'new_status',     'rejected'
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reject_borrow_request(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_borrow_request(UUID, UUID, TEXT) TO authenticated;


-- ─────────────────────────────────────────────────────────────────────────────
-- 5. NEW: partial_return_borrow_request
--    Records a partial return for a single item within an issued request.
--    Sets request status to 'partially_returned' if items remain outstanding.
-- ─────────────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.partial_return_borrow_request(UUID, UUID, INTEGER, UUID, TEXT);
CREATE OR REPLACE FUNCTION public.partial_return_borrow_request(
    p_request_id    UUID,
    p_item_id       UUID,
    p_return_qty    INTEGER,
    p_receiver_id   UUID,
    p_notes         TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item         RECORD;
    v_comp         RECORD;
    v_req          RECORD;
    v_outstanding  INTEGER;
    v_prev_qty     INTEGER;
    v_new_qty      INTEGER;
    v_all_returned BOOLEAN;
BEGIN
    -- Anti-spoofing
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;
    IF auth.uid() != p_receiver_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller identity does not match receiver ID.';
    END IF;

    -- Role check
    IF NOT public.is_admin() AND NOT public.is_lab_assistant() THEN
        RAISE EXCEPTION 'Unauthorized: Only laboratory administrators and assistants can process returns.';
    END IF;

    -- Validate quantity
    IF p_return_qty IS NULL OR p_return_qty <= 0 THEN
        RAISE EXCEPTION 'Validation Error: Return quantity must be a positive integer greater than zero.';
    END IF;

    -- Fetch and lock the request
    SELECT * INTO v_req
    FROM public.borrow_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found: %', p_request_id;
    END IF;

    IF v_req.status NOT IN ('issued', 'partially_returned') THEN
        RAISE EXCEPTION 'Invalid transition: Request % is currently "%" — only issued or partially_returned requests accept partial returns.',
            v_req.request_number, v_req.status;
    END IF;

    -- Fetch and lock the specific item
    SELECT * INTO v_item
    FROM public.borrow_request_items
    WHERE id = p_item_id AND request_id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Item not found in request %', p_request_id;
    END IF;

    v_outstanding := v_item.quantity_issued - v_item.quantity_returned;

    IF v_outstanding <= 0 THEN
        RAISE EXCEPTION 'No outstanding quantity to return for this item (already fully returned).';
    END IF;

    IF p_return_qty > v_outstanding THEN
        RAISE EXCEPTION 'Return quantity (%) exceeds outstanding issued quantity (%) for this item.',
            p_return_qty, v_outstanding;
    END IF;

    -- Fetch and lock component
    SELECT * INTO v_comp
    FROM public.components
    WHERE id = v_item.component_id
    FOR UPDATE;

    v_prev_qty := v_comp.quantity_on_hand;
    v_new_qty  := v_comp.quantity_on_hand + p_return_qty;

    -- Restore stock
    UPDATE public.components
    SET
        quantity_on_hand   = quantity_on_hand   + p_return_qty,
        total_quantity     = total_quantity     + p_return_qty,
        available_quantity = available_quantity + p_return_qty,
        updated_at         = timezone('utc', now())
    WHERE id = v_item.component_id;

    -- Update item returned quantity and status
    UPDATE public.borrow_request_items
    SET
        quantity_returned = quantity_returned + p_return_qty,
        status = CASE
                    WHEN (quantity_returned + p_return_qty) >= quantity_issued THEN 'returned'
                    ELSE 'issued'
                 END,
        updated_at = timezone('utc', now())
    WHERE id = p_item_id;

    -- Log partial return transaction
    INSERT INTO public.inventory_transactions (
        component_id,
        user_id,
        performed_by,
        transaction_type,
        quantity_delta,
        quantity,
        previous_quantity,
        new_quantity,
        borrow_request_id,
        reference_request_id,
        notes
    ) VALUES (
        v_item.component_id,
        p_receiver_id,
        p_receiver_id,
        'borrow_returned',
        p_return_qty,
        p_return_qty,
        v_prev_qty,
        v_new_qty,
        p_request_id,
        p_request_id,
        COALESCE(p_notes, 'Partial return — ' || v_req.request_number)
    );

    -- Determine whether all items across the request are now fully returned
    SELECT NOT EXISTS (
        SELECT 1 FROM public.borrow_request_items
        WHERE request_id = p_request_id
          AND quantity_issued > quantity_returned
          AND id != p_item_id -- exclude the item we just updated
    ) AND (p_return_qty >= v_outstanding) -- and this item is now fully returned
    INTO v_all_returned;

    -- Update overall request status
    UPDATE public.borrow_requests
    SET
        status = CASE
                    WHEN v_all_returned THEN 'returned'
                    ELSE 'partially_returned'
                 END,
        actual_return_date = CASE WHEN v_all_returned THEN timezone('utc', now()) ELSE actual_return_date END,
        notes      = COALESCE(p_notes, notes),
        updated_at = timezone('utc', now())
    WHERE id = p_request_id;

    RETURN jsonb_build_object(
        'success',             true,
        'request_id',          p_request_id,
        'request_number',      v_req.request_number,
        'item_id',             p_item_id,
        'quantity_returned',   p_return_qty,
        'all_items_returned',  v_all_returned,
        'new_status',          CASE WHEN v_all_returned THEN 'returned' ELSE 'partially_returned' END
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.partial_return_borrow_request(UUID, UUID, INTEGER, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.partial_return_borrow_request(UUID, UUID, INTEGER, UUID, TEXT) TO authenticated;


-- ─────────────────────────────────────────────────────────────────────────────
-- 6. Performance index on status for queue queries
-- ─────────────────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_borrow_requests_created_at
    ON public.borrow_requests (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_borrow_requests_user_status
    ON public.borrow_requests (user_id, status);

CREATE INDEX IF NOT EXISTS idx_borrow_requests_required_date
    ON public.borrow_requests (required_date)
    WHERE status IN ('approved', 'issued', 'partially_returned');
