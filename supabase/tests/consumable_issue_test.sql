BEGIN;
DO $$
DECLARE
    staff uuid := gen_random_uuid();
    supply uuid := gen_random_uuid();
    equipment uuid := gen_random_uuid();
    request uuid;
    mixed boolean;
BEGIN
    INSERT INTO auth.users(id, email) VALUES (staff, 'supply-check@example.test');
    PERFORM public.bootstrap_initial_admin('supply-check@example.test');
    PERFORM set_config('request.jwt.claim.sub', staff::text, true);

    INSERT INTO public.components(id, sku, name, total_quantity, quantity_on_hand, is_consumable)
    VALUES (supply, 'TEST-WIRE', 'Wire', 10, 10, true),
           (equipment, 'TEST-METER', 'Meter', 10, 10, false);

    FOREACH mixed IN ARRAY ARRAY[false, true] LOOP
        INSERT INTO public.borrow_requests(user_id, purpose, required_date)
        VALUES (staff, 'Bench test', CASE WHEN mixed THEN now() + interval '1 day' END)
        RETURNING id INTO request;
        INSERT INTO public.borrow_request_items(request_id, component_id, quantity_requested)
        VALUES (request, supply, 2);
        IF mixed THEN
            INSERT INTO public.borrow_request_items(request_id, component_id, quantity_requested)
            VALUES (request, equipment, 1);
        END IF;

        PERFORM public.approve_borrow_request(request, staff, NULL);
        PERFORM public.issue_borrow_request(request, staff, NULL);
        IF NOT EXISTS (SELECT FROM public.borrow_request_items WHERE request_id = request
                AND component_id = supply AND quantity_consumed = 2 AND quantity_issued = 0) THEN
            RAISE EXCEPTION 'Consumable issue was not recorded';
        END IF;
        IF mixed THEN
            PERFORM public.return_borrow_request(request, staff, NULL);
        ELSIF NOT EXISTS (SELECT FROM public.borrow_requests WHERE id = request
                AND status = 'fulfilled' AND required_date IS NULL AND expected_return_date IS NULL) THEN
            RAISE EXCEPTION 'Consumed-only request must close without a deadline';
        END IF;
    END LOOP;
    IF (SELECT quantity_on_hand FROM public.components WHERE id = supply) <> 6
       OR (SELECT quantity_on_hand FROM public.components WHERE id = equipment) <> 10 THEN
        RAISE EXCEPTION 'Incorrect stock after mixed return';
    END IF;
END $$;
ROLLBACK;
