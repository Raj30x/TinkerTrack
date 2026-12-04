BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('11111111-1111-4111-8111-111111111111','student@security.test'),
 ('22222222-2222-4222-8222-222222222222','other@security.test');
INSERT INTO public.components(id,sku,name,total_quantity,quantity_on_hand)
 VALUES ('33333333-3333-4333-8333-333333333333','SECURITY-TEST','Test part',10,10);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
DO $$
BEGIN
    BEGIN
        INSERT INTO public.borrow_requests(user_id,student_id,purpose,required_date)
        VALUES ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','Security check',now()+interval '1 day');
        RAISE EXCEPTION 'Mismatched borrowers accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO public.borrow_requests(user_id,purpose,required_date,approved_by)
        VALUES ('11111111-1111-4111-8111-111111111111','Security check',now()+interval '1 day','22222222-2222-4222-8222-222222222222');
        RAISE EXCEPTION 'Forged approval accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
INSERT INTO public.borrow_requests(id,user_id,purpose,required_date,status)
VALUES ('44444444-4444-4444-8444-444444444444','11111111-1111-4111-8111-111111111111','Legitimate request',now()+interval '1 day','pending');
DO $$
BEGIN
    BEGIN
        INSERT INTO public.borrow_request_items(request_id,component_id,quantity_requested,quantity_issued)
        VALUES ('44444444-4444-4444-8444-444444444444','33333333-3333-4333-8333-333333333333',1,1);
        RAISE EXCEPTION 'Forged issue accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
INSERT INTO public.borrow_request_items(request_id,component_id,quantity_requested)
VALUES ('44444444-4444-4444-8444-444444444444','33333333-3333-4333-8333-333333333333',1);
UPDATE public.borrow_requests SET status='cancelled'
WHERE id='44444444-4444-4444-8444-444444444444';
DO $$
BEGIN
    BEGIN
        INSERT INTO public.borrow_request_items(request_id,component_id,quantity_requested)
        VALUES ('44444444-4444-4444-8444-444444444444','33333333-3333-4333-8333-333333333333',2);
        RAISE EXCEPTION 'Closed request accepted another item';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'Items can only be added%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
SELECT public.bootstrap_initial_admin('student@security.test');
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    BEGIN
        UPDATE public.components SET quantity_on_hand = 999 WHERE id = '33333333-3333-4333-8333-333333333333';
        RAISE EXCEPTION 'Direct stock update accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        INSERT INTO public.components (sku,name,quantity_on_hand)
        VALUES ('FORGED-STOCK','Forged stock',100);
        RAISE EXCEPTION 'Unaudited initial stock accepted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'Create the component with zero stock%' THEN RAISE; END IF;
    END;
    INSERT INTO public.components (sku,name,quantity_on_hand,total_quantity,available_quantity,quantity_reserved,reserved_quantity)
    VALUES ('EMPTY-CATALOG','Legitimate component',0,0,0,0,0);
    PERFORM public.record_stock_receipt('33333333-3333-4333-8333-333333333333', 2, 'Security test', NULL);
    IF NOT EXISTS (SELECT FROM public.components
        WHERE id = '33333333-3333-4333-8333-333333333333' AND quantity_on_hand = 12) THEN
        RAISE EXCEPTION 'Authorized receipt failed';
    END IF;
END $$;
RESET ROLE;
ROLLBACK;
