BEGIN;
-- PostgreSQL requires recreating the function when adding a result column.
DROP FUNCTION public.faculty_request_queue();
CREATE FUNCTION public.faculty_request_queue()
RETURNS TABLE(id uuid, request_number text, requester_name text, purpose text, status public.borrow_status, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT r.id, r.request_number, p.full_name, r.purpose, r.status, r.created_at
    FROM public.borrow_requests r JOIN public.profiles p ON p.id = r.user_id
    WHERE public.is_faculty() AND p.role = 'student' AND r.removed_at IS NULL
      AND r.status IN ('pending','rejected','cancelled')
    ORDER BY r.created_at DESC, r.id DESC
$$;

REVOKE ALL ON FUNCTION public.faculty_request_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.faculty_request_queue() TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
