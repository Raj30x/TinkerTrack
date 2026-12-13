BEGIN;

-- Seed under a write lock so requests and stock transactions created during
-- deployment cannot advance past the starting values.
LOCK TABLE public.borrow_requests, public.inventory_transactions IN SHARE ROW EXCLUSIVE MODE;
CREATE TABLE app_private.document_counters (
    prefix text NOT NULL,
    year text NOT NULL,
    last_number bigint NOT NULL CHECK (last_number > 0),
    PRIMARY KEY (prefix, year)
);
REVOKE ALL ON app_private.document_counters FROM PUBLIC, anon, authenticated;

INSERT INTO app_private.document_counters
SELECT split_part(number, '-', 1), split_part(number, '-', 2),
       max(split_part(number, '-', 3)::bigint)
FROM (
    SELECT request_number AS number FROM public.borrow_requests
    UNION ALL
    SELECT transaction_number FROM public.inventory_transactions
) AS documents
WHERE number ~ '^(REQ|TXN)-[0-9]{4}-[0-9]+$'
GROUP BY 1, 2 HAVING max(split_part(number, '-', 3)::bigint) > 0;

CREATE FUNCTION app_private.next_document_number(p_prefix text)
RETURNS text LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    document_year text := to_char(now() AT TIME ZONE 'UTC', 'YYYY');
    suffix text;
BEGIN
    INSERT INTO app_private.document_counters AS counter (prefix, year, last_number)
    VALUES (p_prefix, document_year, 1)
    ON CONFLICT (prefix, year) DO UPDATE SET last_number = counter.last_number + 1
    RETURNING last_number::text INTO suffix;
    RETURN p_prefix || '-' || document_year || '-' || lpad(suffix, greatest(5, length(suffix)), '0');
END $$;
REVOKE ALL ON FUNCTION app_private.next_document_number(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.generate_request_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF NEW.request_number IS NULL OR NEW.request_number = '' THEN
        NEW.request_number := app_private.next_document_number('REQ');
    END IF;
    RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.generate_transaction_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF NEW.transaction_number IS NULL OR NEW.transaction_number = '' THEN
        NEW.transaction_number := app_private.next_document_number('TXN');
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.generate_request_number(), public.generate_transaction_number()
    FROM PUBLIC, anon, authenticated;

-- Invoker rights preserve the existing row policies and column grants.
CREATE FUNCTION public.submit_borrow_request(
    p_id uuid, p_purpose text, p_project_name text, p_course_code text,
    p_expected_return_date timestamptz, p_notes text, p_items jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
    borrower uuid := auth.uid();
    inserted_id uuid;
BEGIN
    IF borrower IS NULL OR p_id IS NULL THEN
        RAISE EXCEPTION 'Sign in before submitting a request.';
    END IF;
    IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'Select at least one component.';
    END IF;
    IF jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Select at least one component.';
    END IF;

    INSERT INTO public.borrow_requests (id, user_id, student_id, purpose, project_name,
        course_code, expected_return_date, required_date, notes, status)
    VALUES (p_id, borrower, borrower, btrim(p_purpose), p_project_name,
        p_course_code, p_expected_return_date, p_expected_return_date, p_notes, 'pending')
    ON CONFLICT (id) DO NOTHING RETURNING id INTO inserted_id;

    IF inserted_id IS NULL THEN
        IF EXISTS (SELECT FROM public.borrow_requests WHERE id = p_id AND user_id = borrower) THEN
            RETURN p_id; -- Retry after a lost response.
        END IF;
        RAISE EXCEPTION 'Could not submit this request. Start a new request and try again.';
    END IF;

    INSERT INTO public.borrow_request_items (request_id, component_id, quantity_requested)
    SELECT p_id, item.component_id, item.quantity_requested
    FROM jsonb_to_recordset(p_items) AS item(component_id uuid, quantity_requested integer);
    RETURN inserted_id;
END $$;
REVOKE ALL ON FUNCTION public.submit_borrow_request(uuid,text,text,text,timestamptz,text,jsonb)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_borrow_request(uuid,text,text,text,timestamptz,text,jsonb)
    TO authenticated;
COMMIT;
