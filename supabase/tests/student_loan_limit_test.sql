BEGIN;
DO $$
DECLARE
    student uuid := gen_random_uuid();
    equipment uuid := gen_random_uuid();
    supply uuid := gen_random_uuid();
    draft uuid;
    items jsonb;
    deadline timestamptz;
BEGIN
    INSERT INTO auth.users(id,email) VALUES (student,'limit@student.test');
    INSERT INTO public.components(id,sku,name,quantity_on_hand,total_quantity,is_consumable)
        VALUES (equipment,'LIMIT-1','Meter',5,5,false),(supply,'LIMIT-2','Wire',5,5,true);
    PERFORM set_config('request.jwt.claim.sub',student::text,true);
    items := jsonb_build_array(jsonb_build_object('component_id',supply,'quantity_requested',1));
    PERFORM public.submit_borrow_request(gen_random_uuid(),'Supplies only',NULL,NULL,NULL,NULL,items);
    items := items || jsonb_build_array(jsonb_build_object('component_id',equipment,'quantity_requested',1));
    PERFORM public.submit_borrow_request(gen_random_uuid(),'Boundary test',NULL,NULL,now()+interval '14 days',NULL,items);
    FOREACH deadline IN ARRAY ARRAY[NULL::timestamptz, now(), now()+interval '15 days'] LOOP
        draft := gen_random_uuid();
        BEGIN
            PERFORM public.submit_borrow_request(draft,'Mixed items',NULL,NULL,deadline,NULL,items);
            RAISE EXCEPTION 'Invalid deadline accepted';
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM NOT LIKE 'Student loans require%' THEN RAISE; END IF;
        END;
        IF EXISTS (SELECT FROM public.borrow_requests WHERE id = draft) THEN
            RAISE EXCEPTION 'Failed submission left an orphan request';
        END IF;
    END LOOP;
    draft := gen_random_uuid();
    PERFORM public.submit_borrow_request(draft,'Transition test',NULL,NULL,now()+interval '7 days',NULL,items);
    UPDATE public.borrow_requests SET status = 'approved' WHERE id = draft;
    BEGIN
        UPDATE public.borrow_requests SET status = 'issued', required_date = now()+interval '20 days'
        WHERE id = draft;
        RAISE EXCEPTION 'Invalid issue allowed';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'Student loans require%' THEN RAISE; END IF;
    END;
END $$;
INSERT INTO auth.users(id,email) VALUES
 ('a0000000-0000-4000-8000-000000000001','admin@lookup.test'),
 ('a0000000-0000-4000-8000-000000000002','assistant@lookup.test');
SELECT public.bootstrap_initial_admin('admin@lookup.test');
SELECT set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
SELECT public.secure_update_user_role('a0000000-0000-4000-8000-000000000002','lab_assistant');
UPDATE public.profiles SET full_name = 'Loan Test Student', student_or_staff_id = 'ECE-123' WHERE email = 'limit@student.test';
INSERT INTO public.borrow_requests(user_id,purpose,required_date,status)
SELECT id,'Due today',now(),'partially_returned' FROM public.profiles WHERE email = 'limit@student.test';
INSERT INTO public.borrow_requests(user_id,purpose,required_date,status)
SELECT id,'Overdue',now()-interval '1 day','issued' FROM public.profiles WHERE email = 'limit@student.test';
SELECT set_config('request.jwt.claim.sub',id::text,true) FROM public.profiles WHERE email = 'limit@student.test';
SET LOCAL ROLE authenticated;
DO $$
BEGIN
    IF EXISTS (SELECT FROM public.find_borrowers('', 'all')) THEN RAISE EXCEPTION 'Student lookup leak'; END IF;
    PERFORM set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',true);
    IF (SELECT count(*) FROM public.find_borrowers('test stud','on_loan')) <> 2
       OR (SELECT count(*) FROM public.find_borrowers('ece-123','due_today')) <> 1
       OR (SELECT count(*) FROM public.find_borrowers('limit@student.test','overdue')) <> 1
       OR (SELECT count(*) FROM public.find_borrowers('REQ-','on_loan')) <> 2
    THEN RAISE EXCEPTION 'Incorrect loan search'; END IF;
END $$;
ROLLBACK;
