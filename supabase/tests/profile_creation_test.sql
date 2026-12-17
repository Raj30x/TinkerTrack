BEGIN;
INSERT INTO auth.users(id,email,raw_user_meta_data)
VALUES ('abcd1234-0000-4000-8000-000000000001','profile@trigger.test','{"role":"admin"}');
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM public.profiles WHERE id='abcd1234-0000-4000-8000-000000000001' AND role='student') THEN
    RAISE EXCEPTION 'Expected student profile from signup trigger';
  END IF;
END $$;
DELETE FROM auth.users WHERE id='abcd1234-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub','abcd1234-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  IF EXISTS (SELECT FROM public.profiles WHERE id=auth.uid()) THEN
    RAISE EXCEPTION 'Deleted profile still visible';
  END IF;
  BEGIN
    INSERT INTO public.profiles(id,email,full_name,role)
    VALUES (auth.uid(),'profile@trigger.test','Deleted user','student');
    RAISE EXCEPTION 'Stale client recreated a deleted profile';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
ROLLBACK;
