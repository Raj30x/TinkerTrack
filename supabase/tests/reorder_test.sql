BEGIN;
DO $$
DECLARE
    staff uuid := gen_random_uuid();
    part uuid := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id,email) VALUES (staff, 'reorder@example.test');
    INSERT INTO public.components (id,name,sku,min_threshold) VALUES (part,'Wire','REORDER-TEST',3);
    PERFORM set_config('request.jwt.claim.sub',staff::text,true);
    BEGIN
        PERFORM public.advance_component_reorder(part,0,'to_order');
        RAISE EXCEPTION 'Student queued a reorder';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'Only lab assistants%' THEN RAISE; END IF;
    END;
    PERFORM public.bootstrap_initial_admin('reorder@example.test');
    PERFORM public.advance_component_reorder(part,0,'to_order');
    PERFORM public.advance_component_reorder(part,1,'ordered');
    PERFORM public.advance_component_reorder(part,2,'received',5,'PO-1');
    BEGIN
        PERFORM public.advance_component_reorder(part,2,'received',5,'PO-1');
        RAISE EXCEPTION 'Duplicate receipt accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'This reorder has changed%' THEN RAISE; END IF;
    END;
    IF NOT EXISTS (SELECT FROM public.components WHERE id = part AND quantity_on_hand = 5
            AND reorder_status = 'received' AND reorder_revision = 3)
       OR (SELECT count(*) FROM public.inventory_transactions WHERE component_id = part AND transaction_type = 'stock_in') <> 1 THEN
        RAISE EXCEPTION 'Receipt must update stock, order status and ledger exactly once';
    END IF;
END $$;
ROLLBACK;
