BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('10000000-aaaa-4000-8000-000000000001','admin@removal.test'),
 ('10000000-aaaa-4000-8000-000000000002','student@removal.test'),
 ('10000000-aaaa-4000-8000-000000000003','faculty@removal.test'),
 ('10000000-aaaa-4000-8000-000000000004','assistant@removal.test');
SELECT public.bootstrap_initial_admin('admin@removal.test');
SELECT set_config('request.jwt.claim.sub','10000000-aaaa-4000-8000-000000000001',true);
SELECT public.secure_update_user_role('10000000-aaaa-4000-8000-000000000003','faculty');
SELECT public.secure_update_user_role('10000000-aaaa-4000-8000-000000000004','lab_assistant');
INSERT INTO public.components(id,name,sku) VALUES ('10000000-aaaa-4000-8000-000000000005','Wire','REMOVAL-TEST');
INSERT INTO public.borrow_requests(id,user_id,purpose,required_date,status)
SELECT gen_random_uuid(),'10000000-aaaa-4000-8000-000000000002','removal ' || state,now(),state::public.borrow_status
FROM unnest(ARRAY['pending','rejected','cancelled','issued']) state;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
    admin_id uuid := auth.uid();
    student uuid := '10000000-aaaa-4000-8000-000000000002';
    pending_id uuid := (SELECT id FROM public.borrow_requests WHERE purpose = 'removal pending');
    issued_id uuid := (SELECT id FROM public.borrow_requests WHERE purpose = 'removal issued');
BEGIN
    BEGIN
        PERFORM public.delete_lab_user(admin_id);
        RAISE EXCEPTION 'Self deletion allowed';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'Only an administrator%' THEN RAISE; END IF;
    END;
    PERFORM set_config('request.jwt.claim.sub',student::text,true);
    IF EXISTS (SELECT FROM public.faculty_request_queue()) THEN RAISE EXCEPTION 'Queue leaked'; END IF;
    BEGIN
        PERFORM public.remove_borrow_request(pending_id);
        RAISE EXCEPTION 'Student removed request';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'This request is unavailable%' THEN RAISE; END IF;
    END;
    PERFORM set_config('request.jwt.claim.sub','10000000-aaaa-4000-8000-000000000003',true);
    IF (SELECT count(*) FROM public.faculty_request_queue() WHERE purpose LIKE 'removal %' AND created_at IS NOT NULL) <> 3 THEN
        RAISE EXCEPTION 'Incorrect faculty queue';
    END IF;
    BEGIN
        PERFORM public.delete_lab_user(student);
        RAISE EXCEPTION 'Faculty deleted account';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'Only an administrator%' THEN RAISE; END IF;
    END;
    PERFORM public.remove_borrow_request(pending_id);
    PERFORM set_config('request.jwt.claim.sub','10000000-aaaa-4000-8000-000000000004',true);
    PERFORM public.record_stock_receipt('10000000-aaaa-4000-8000-000000000005',5,'TEST',NULL);
    PERFORM public.remove_borrow_request((SELECT id FROM public.borrow_requests WHERE purpose = 'removal rejected'));
    PERFORM set_config('request.jwt.claim.sub',admin_id::text,true);
    PERFORM public.remove_borrow_request((SELECT id FROM public.borrow_requests WHERE purpose = 'removal cancelled'));
    IF (SELECT count(*) FROM public.borrow_requests WHERE purpose LIKE 'removal %') <> 1 THEN
        RAISE EXCEPTION 'Removed requests still visible';
    END IF;
    BEGIN
        PERFORM public.remove_borrow_request(issued_id);
        RAISE EXCEPTION 'Issued request removed';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'Only pending%' THEN RAISE; END IF;
    END;
    BEGIN
        PERFORM public.delete_lab_user(student);
        RAISE EXCEPTION 'Account with active loan deleted';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE 'Resolve pending%' THEN RAISE; END IF;
    END;
END $$;
RESET ROLE;
UPDATE public.borrow_requests SET status = 'returned' WHERE purpose = 'removal issued';
SET LOCAL ROLE authenticated;
SELECT public.delete_lab_user('10000000-aaaa-4000-8000-000000000002');
SELECT public.delete_lab_user('10000000-aaaa-4000-8000-000000000004');
RESET ROLE;
DO $$
BEGIN
    IF EXISTS (SELECT FROM auth.users WHERE email = 'student@removal.test')
       OR EXISTS (SELECT FROM public.profiles WHERE email = 'student@removal.test')
       OR NOT EXISTS (SELECT FROM public.borrow_requests WHERE purpose = 'removal issued' AND user_id IS NULL)
    THEN RAISE EXCEPTION 'Account deletion or history retention failed'; END IF;
    IF NOT EXISTS (SELECT FROM public.inventory_transactions
        WHERE component_id = '10000000-aaaa-4000-8000-000000000005' AND quantity = 5
          AND performed_by IS NULL AND user_id IS NULL)
    THEN RAISE EXCEPTION 'Stock receipt lost'; END IF;
    IF (SELECT count(*) FROM public.audit_logs WHERE action = 'REMOVE' AND table_name = 'borrow_requests') <> 3
    THEN RAISE EXCEPTION 'Missing request removal audits'; END IF;
END $$;
ROLLBACK;
