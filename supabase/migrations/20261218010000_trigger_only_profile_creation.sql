-- The AFTER INSERT trigger runs as its owner. Browsers only need profile reads and updates.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_proc p ON p.oid = t.tgfoid
    WHERE t.tgrelid = 'auth.users'::regclass
      AND p.oid = 'public.handle_new_user()'::regprocedure
      AND p.prosecdef AND t.tgenabled IN ('O','A')
      AND t.tgtype = 5 -- AFTER INSERT, FOR EACH ROW
  ) THEN
    RAISE EXCEPTION 'Check the auth.users signup trigger before restricting profile inserts';
  END IF;
END $$;
DROP POLICY IF EXISTS profiles_insert_self ON public.profiles;
REVOKE INSERT ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
COMMIT;
