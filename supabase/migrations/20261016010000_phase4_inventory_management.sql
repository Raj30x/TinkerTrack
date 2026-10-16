-- =====================================================================================
-- TinkerTrack Database Migration: Phase 04 Component Catalog & Inventory Management
-- Migration Version: 20261016010000
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description: Transactional stored procedures for atomic stock receipts and adjustments,
--              concurrency row-level locking (FOR UPDATE), quantity invariant enforcement,
--              and performance indexes for catalog search and filtering.
-- =====================================================================================

-- =====================================================================================
-- 1. SEARCH & FILTERING PERFORMANCE INDEXES
-- =====================================================================================

CREATE INDEX IF NOT EXISTS idx_components_name_search
ON public.components (LOWER(name));

CREATE INDEX IF NOT EXISTS idx_components_manufacturer_search
ON public.components (LOWER(manufacturer))
WHERE manufacturer IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_components_active_category
ON public.components (is_active, category_id);

-- =====================================================================================
-- 2. ATOMIC STOCK RECEIPT TRANSACTION (Requirement: Task 4 & Task 6)
-- =====================================================================================
-- Records incoming hardware stock received in the laboratory.
-- Features:
--   1. Authoritative verification: Caller must have 'admin' or 'lab_assistant' role.
--   2. Strict input validation: p_quantity must be greater than zero.
--   3. Concurrency safety: Locks target component row with FOR UPDATE.
--   4. Atomic update: Mutates physical stock quantity and triggers compatibility sync.
--   5. Guaranteed audit ledger: Emits 'stock_in' inventory transaction with user reference.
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

    -- 7. Compose transaction audit notes
    v_full_notes := pg_catalog.concat_ws(' | ',
        CASE 
            WHEN p_reference IS NOT NULL AND pg_catalog.btrim(p_reference) != '' 
            THEN 'Ref: ' || pg_catalog.btrim(p_reference) 
            ELSE NULL 
        END,
        pg_catalog.nullif(pg_catalog.btrim(p_notes), '')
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

-- Restrict execution permissions
REVOKE EXECUTE ON FUNCTION public.record_stock_receipt(UUID, INTEGER, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_stock_receipt(UUID, INTEGER, TEXT, TEXT) TO authenticated;

-- =====================================================================================
-- 3. ATOMIC STOCK ADJUSTMENT TRANSACTION (Requirement: Task 4 & Task 6)
-- =====================================================================================
-- Performs justified inventory corrections (cycle count audit adjustments, damage loss, etc.).
-- Features:
--   1. Authoritative verification: Caller must have 'admin' or 'lab_assistant' role.
--   2. Invariant verification: Prevents negative physical stock (CHECK chk_positive_physical_stock).
--   3. Invariant verification: Prevents reducing physical stock below reserved loan stock.
--   4. Non-zero delta enforcement: p_adjustment_quantity cannot be 0.
--   5. Mandatory justification: p_reason is strictly required for audit compliance.
--   6. Concurrency safety: Locks target component row with FOR UPDATE.
--   7. Guaranteed audit ledger: Emits transaction movement record with previous and new levels.
-- =====================================================================================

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

    -- 5. Validate mandatory justification reason
    v_clean_reason := pg_catalog.btrim(COALESCE(p_reason, ''));
    IF v_clean_reason = '' THEN
        RAISE EXCEPTION 'Validation Error: A justified reason must be provided for laboratory inventory adjustment.';
    END IF;

    -- 6. Validate transaction type
    IF p_transaction_type IS NULL OR p_transaction_type NOT IN ('audit_adjustment', 'stock_in', 'stock_out', 'damaged_loss') THEN
        RAISE EXCEPTION 'Validation Error: Invalid transaction type "%". Permitted types: audit_adjustment, stock_in, stock_out, damaged_loss.', p_transaction_type;
    END IF;
    v_txn_type := p_transaction_type::public.transaction_type;

    -- 7. Normalize delta for inherently directional transaction types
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

    -- 11. Enforce reserved stock invariant: physical stock cannot be reduced below active hardware loans
    IF v_new_qty < v_comp.quantity_reserved THEN
        RAISE EXCEPTION 'Stock Adjustment Error: New physical stock (%) cannot be less than currently reserved loan stock (%).',
            v_new_qty, v_comp.quantity_reserved;
    END IF;

    -- 12. Update component stock
    UPDATE public.components
    SET quantity_on_hand = v_new_qty,
        updated_at = pg_catalog.timezone('utc', pg_catalog.now())
    WHERE id = p_component_id;

    -- 13. Compose transaction audit notes
    v_full_notes := pg_catalog.concat_ws(' - ',
        'Reason: ' || v_clean_reason,
        pg_catalog.nullif(pg_catalog.btrim(p_notes), '')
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

-- Restrict execution permissions
REVOKE EXECUTE ON FUNCTION public.adjust_stock(UUID, INTEGER, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_stock(UUID, INTEGER, TEXT, TEXT, TEXT) TO authenticated;
