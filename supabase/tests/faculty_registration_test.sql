BEGIN;

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('fa000000-0000-4000-8000-000000000001', 'applicant@faculty.test',
    '{"registration_kind":"faculty_application","role":"admin","full_name":"Faculty Applicant","department":"ECE","student_id":"FAC-17","faculty_reason":"Supervise the laboratory course."}'),
  ('fa000000-0000-4000-8000-000000000002', 'reviewer@faculty.test', '{}');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM public.profiles WHERE id = 'fa000000-0000-4000-8000-000000000001' AND role = 'member'
  ) THEN
    RAISE EXCEPTION 'Faculty registration must create a member profile';
  END IF;
  IF NOT EXISTS (
    SELECT FROM public.access_requests
    WHERE applicant_id = 'fa000000-0000-4000-8000-000000000001'
      AND email = 'applicant@faculty.test' AND status = 'pending' AND requested_role = 'faculty'
  ) THEN
    RAISE EXCEPTION 'Signup did not create a pending admin request';
  END IF;
END $$;

-- Temporarily seed the reviewer in this rolled-back fixture.
ALTER TABLE public.profiles DISABLE TRIGGER trg_prevent_profile_escalation;
UPDATE public.profiles SET role = 'admin' WHERE id = 'fa000000-0000-4000-8000-000000000002';
ALTER TABLE public.profiles ENABLE TRIGGER trg_prevent_profile_escalation;

SELECT set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  IF public.is_faculty() OR EXISTS (SELECT FROM public.access_requests WHERE email = 'applicant@faculty.test') THEN
    RAISE EXCEPTION 'Applicant has elevated access before approval';
  END IF;
  BEGIN
    PERFORM public.approve_access_request('fa000000-0000-4000-8000-000000000099');
    RAISE EXCEPTION 'Expected applicant approval to be blocked';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Unauthorized:%' THEN RAISE; END IF;
  END;
  BEGIN
    INSERT INTO public.borrow_requests (id, user_id, student_id, purpose, status)
    VALUES ('fa000000-0000-4000-8000-000000000099', auth.uid(), auth.uid(), 'Member request', 'pending');
    RAISE EXCEPTION 'Expected applicant borrowing to be blocked';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

SELECT set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000002', true);
DO $$
DECLARE req uuid;
BEGIN
  SELECT id INTO STRICT req FROM public.access_requests
    WHERE applicant_id = 'fa000000-0000-4000-8000-000000000001' AND status = 'pending';
  PERFORM public.approve_access_request(req);
  IF NOT EXISTS (SELECT FROM public.access_requests WHERE id = req AND status = 'approved') THEN
    RAISE EXCEPTION 'Approval did not update the admin queue';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', 'fa000000-0000-4000-8000-000000000001', true);
DO $$
BEGIN
  IF NOT public.is_faculty() THEN
    RAISE EXCEPTION 'Approval did not grant faculty access';
  END IF;
END $$;
ROLLBACK;
