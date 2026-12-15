BEGIN;

-- Enforce the same campus calendar on direct item inserts and workflow transitions.
CREATE FUNCTION app_private.check_student_loan_deadline()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    loan public.borrow_requests%ROWTYPE;
    due_day date;
    submitted_day date;
    today date := (statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
    IF TG_TABLE_NAME = 'borrow_request_items' THEN
        IF NOT EXISTS (SELECT FROM public.components WHERE id = NEW.component_id AND NOT is_consumable) THEN
            RETURN NEW;
        END IF;
        SELECT * INTO STRICT loan FROM public.borrow_requests WHERE id = NEW.request_id;
    ELSE
        loan := NEW;
        IF NOT EXISTS (
            SELECT FROM public.borrow_request_items i JOIN public.components c ON c.id = i.component_id
            WHERE i.request_id = loan.id AND NOT c.is_consumable
        ) THEN RETURN NEW; END IF;
    END IF;
    IF NOT EXISTS (SELECT FROM public.profiles WHERE id = loan.user_id AND role = 'student') THEN
        RETURN NEW;
    END IF;
    submitted_day := (loan.created_at AT TIME ZONE 'Asia/Kolkata')::date;
    due_day := (loan.required_date AT TIME ZONE 'Asia/Kolkata')::date;
    IF due_day IS NULL OR due_day <= submitted_day OR due_day > submitted_day + 14
       OR due_day IS DISTINCT FROM (loan.expected_return_date AT TIME ZONE 'Asia/Kolkata')::date THEN
        RAISE EXCEPTION 'Student loans require a return date 1 to 14 days after submission. Please submit a new request.';
    END IF;
    IF due_day < today THEN
        RAISE EXCEPTION 'The return date has passed. Please submit a new request.';
    END IF;
    RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION app_private.check_student_loan_deadline() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER validate_student_loan_item AFTER INSERT ON public.borrow_request_items
    FOR EACH ROW EXECUTE FUNCTION app_private.check_student_loan_deadline();
CREATE TRIGGER validate_student_loan_transition BEFORE UPDATE OF status ON public.borrow_requests
    FOR EACH ROW WHEN (NEW.status IN ('approved','issued') AND OLD.status IN ('pending','approved')
                       AND OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION app_private.check_student_loan_deadline();
-- Expose only request identifiers and counter-service details to authorized staff.
CREATE FUNCTION public.find_borrowers(p_search text, p_status text)
RETURNS TABLE(request_id uuid, full_name text, student_or_staff_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT r.id, p.full_name, p.student_or_staff_id
    FROM public.borrow_requests r LEFT JOIN public.profiles p ON p.id = r.user_id
    CROSS JOIN (SELECT lower(btrim(p_search)) AS term,
        (now() AT TIME ZONE 'Asia/Kolkata')::date AS today) q
    WHERE (public.is_admin() OR public.is_lab_assistant()) AND r.removed_at IS NULL
      AND (q.term = '' OR strpos(lower(r.request_number), q.term) > 0
           OR strpos(lower(p.full_name), q.term) > 0
           OR strpos(lower(p.student_or_staff_id), q.term) > 0
           OR lower(p.email) = q.term)
      AND CASE p_status
        WHEN 'all' THEN true
        WHEN 'on_loan' THEN r.status IN ('issued','partially_returned')
        WHEN 'due_today' THEN r.status IN ('issued','partially_returned')
            AND (r.required_date AT TIME ZONE 'Asia/Kolkata')::date = q.today
        WHEN 'overdue' THEN r.status IN ('issued','partially_returned')
            AND (r.required_date AT TIME ZONE 'Asia/Kolkata')::date < q.today
        ELSE r.status::text = p_status END
    ORDER BY CASE WHEN p_status IN ('on_loan','due_today','overdue') THEN r.required_date END,
        r.created_at DESC, r.id
$$;
REVOKE ALL ON FUNCTION public.find_borrowers(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_borrowers(text,text) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
