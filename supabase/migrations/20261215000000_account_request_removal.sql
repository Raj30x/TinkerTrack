BEGIN;

-- Retain stock movements and closed loans when their account is deleted.
ALTER TABLE public.borrow_requests
    ALTER COLUMN student_id DROP NOT NULL, ALTER COLUMN user_id DROP NOT NULL,
    ADD COLUMN removed_at timestamptz;
ALTER TABLE public.inventory_transactions
    ALTER COLUMN performed_by DROP NOT NULL, ALTER COLUMN user_id DROP NOT NULL;

CREATE POLICY hide_removed_requests ON public.borrow_requests AS RESTRICTIVE
    FOR SELECT TO authenticated USING (removed_at IS NULL);

CREATE FUNCTION public.delete_lab_user(p_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF NOT public.is_admin() OR auth.uid() = p_user_id THEN
        RAISE EXCEPTION 'Only an administrator can delete another account.';
    END IF;
    PERFORM 1 FROM public.profiles WHERE id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Account no longer exists.'; END IF;

    IF EXISTS (
        SELECT FROM public.borrow_requests r
        WHERE p_user_id IN (r.student_id, r.user_id)
          AND (r.status IN ('pending','approved','issued','partially_returned')
               OR EXISTS (SELECT FROM public.borrow_request_items i
                          WHERE i.request_id = r.id AND i.quantity_issued > i.quantity_returned))
    ) THEN
        RAISE EXCEPTION 'Resolve pending requests, reservations and outstanding loans before deleting this account.';
    END IF;

    -- Both legacy aliases must be cleared together to avoid restoring a deleted reference.
    UPDATE public.borrow_requests SET student_id = NULL, user_id = NULL
        WHERE p_user_id IN (student_id, user_id);
    UPDATE public.borrow_requests SET approved_by = NULL, reviewed_by = NULL
        WHERE p_user_id IN (approved_by, reviewed_by);
    UPDATE public.inventory_transactions SET user_id = NULL, performed_by = NULL
        WHERE p_user_id IN (user_id, performed_by);
    DELETE FROM auth.users WHERE id = p_user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Account no longer exists.'; END IF;
    INSERT INTO public.audit_logs(table_name,record_id,action,performed_by)
        VALUES ('profiles',p_user_id::text,'DELETE',auth.uid());
END $$;

-- Keep the faculty queue independent of the profile directory and staff workflow permissions.
CREATE FUNCTION public.faculty_request_queue()
RETURNS TABLE(id uuid, request_number text, requester_name text, purpose text, status public.borrow_status)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT r.id, r.request_number, p.full_name, r.purpose, r.status
    FROM public.borrow_requests r JOIN public.profiles p ON p.id = r.user_id
    WHERE public.is_faculty() AND p.role = 'student' AND r.removed_at IS NULL
      AND r.status IN ('pending','rejected','cancelled')
    ORDER BY r.created_at DESC, r.id DESC
$$;

CREATE FUNCTION public.remove_borrow_request(p_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    target public.borrow_requests%ROWTYPE;
BEGIN
    SELECT * INTO target FROM public.borrow_requests WHERE id = p_request_id
        AND removed_at IS NULL FOR UPDATE;
    IF NOT FOUND OR NOT (public.is_admin() OR public.is_lab_assistant() OR
        (public.is_faculty() AND EXISTS (
            SELECT FROM public.profiles WHERE id = target.user_id AND role = 'student'
        ))) THEN
        RAISE EXCEPTION 'This request is unavailable for removal.';
    END IF;
    IF target.status NOT IN ('pending','rejected','cancelled') OR EXISTS (
        SELECT FROM public.borrow_request_items WHERE request_id = p_request_id AND (quantity_issued > 0 OR quantity_consumed > 0)
    ) THEN
        RAISE EXCEPTION 'Only pending, rejected or cancelled requests with no issued items can be removed.';
    END IF;
    UPDATE public.borrow_requests SET removed_at = now(),
        status = CASE WHEN status = 'pending' THEN 'cancelled'::public.borrow_status ELSE status END
        WHERE id = p_request_id;
    INSERT INTO public.audit_logs(table_name,record_id,action,performed_by,old_data)
        VALUES ('borrow_requests',p_request_id::text,'REMOVE',auth.uid(),
            jsonb_build_object('request_number',target.request_number,'status',target.status));
END $$;

REVOKE ALL ON FUNCTION public.delete_lab_user(uuid), public.faculty_request_queue(),
    public.remove_borrow_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_lab_user(uuid), public.faculty_request_queue(),
    public.remove_borrow_request(uuid) TO authenticated;
COMMIT;
