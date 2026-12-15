BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('71111111-1111-4111-8111-111111111111','borrow-first@example.test'),
 ('72222222-2222-4222-8222-222222222222','borrow-second@example.test');
INSERT INTO public.components(id,sku,name,quantity_on_hand,total_quantity)
 VALUES ('73333333-3333-4333-8333-333333333333','BORROW-TEST','Borrow test part',5,5);
SET LOCAL ROLE authenticated;

DO $$
DECLARE
    borrower uuid;
    draft_id uuid;
    items jsonb := '[{"component_id":"73333333-3333-4333-8333-333333333333","quantity_requested":1}]';
    first_number text;
    generated_number text;
BEGIN
    FOREACH borrower IN ARRAY ARRAY['71111111-1111-4111-8111-111111111111'::uuid,
                                    '72222222-2222-4222-8222-222222222222'::uuid] LOOP
        PERFORM set_config('request.jwt.claim.sub',borrower::text,true);
        draft_id := gen_random_uuid();
        PERFORM public.submit_borrow_request(draft_id,'Lab project',NULL,NULL,now()+interval '1 day',NULL,items);
        PERFORM public.submit_borrow_request(draft_id,'Lab project',NULL,NULL,now()+interval '1 day',NULL,items);
        IF (SELECT count(*) FROM public.borrow_request_items i WHERE i.request_id = draft_id) <> 1 THEN
            RAISE EXCEPTION 'Retry changed the number of items';
        END IF;
        SELECT r.request_number INTO STRICT generated_number FROM public.borrow_requests r WHERE r.id = draft_id;
        IF generated_number = first_number THEN RAISE EXCEPTION 'Request numbers collided'; END IF;
        first_number := generated_number;
    END LOOP;
    draft_id := gen_random_uuid();
    BEGIN
        PERFORM public.submit_borrow_request(draft_id,'Invalid part',NULL,NULL,now()+interval '1 day',NULL,
          items || '[{"component_id":"74444444-4444-4444-8444-444444444444","quantity_requested":1}]'::jsonb);
        RAISE EXCEPTION 'Submission with unknown part was accepted';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    IF EXISTS (SELECT FROM public.borrow_requests r WHERE r.id = draft_id) THEN
        RAISE EXCEPTION 'Failed submission left a partial request';
    END IF;
END $$;
ROLLBACK;
