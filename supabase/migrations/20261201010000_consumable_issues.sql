ALTER TYPE public.borrow_status ADD VALUE IF NOT EXISTS 'fulfilled';

ALTER TABLE public.components ADD COLUMN is_consumable boolean NOT NULL DEFAULT false;
ALTER TABLE public.borrow_request_items ADD COLUMN quantity_consumed integer NOT NULL DEFAULT 0
    CHECK (quantity_consumed >= 0 AND quantity_consumed + quantity_issued <= quantity_approved);
ALTER TABLE public.borrow_requests ALTER COLUMN required_date DROP NOT NULL,
    ALTER COLUMN expected_return_date DROP NOT NULL;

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
    v_final_status public.borrow_status := 'fulfilled';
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

        IF NOT v_comp.is_consumable THEN
            IF v_req.required_date IS NULL THEN
                RAISE EXCEPTION 'Loan equipment requires a return date. Submit a new request with a due date.';
            END IF;
            v_final_status := 'issued';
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
            quantity_issued = CASE WHEN v_comp.is_consumable THEN 0 ELSE v_item.quantity_approved END,
            quantity_consumed = CASE WHEN v_comp.is_consumable THEN v_item.quantity_approved ELSE 0 END,
            status = CASE WHEN v_comp.is_consumable THEN 'fulfilled' ELSE 'issued' END::public.borrow_status,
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
        status     = v_final_status,
        required_date = CASE WHEN v_final_status = 'issued' THEN required_date END,
        expected_return_date = CASE WHEN v_final_status = 'issued' THEN expected_return_date END,
        notes      = COALESCE(p_notes, notes),
        updated_at = timezone('utc', now())
    WHERE id = p_request_id;

    RETURN jsonb_build_object(
        'success',        true,
        'request_id',     p_request_id,
        'request_number', v_req.request_number,
        'new_status',     v_final_status
    );
END;
$$;
