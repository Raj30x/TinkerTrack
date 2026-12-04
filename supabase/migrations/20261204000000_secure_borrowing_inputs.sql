-- Browser callers can provide request details, while workflow RPCs own approval and stock fields.
REVOKE INSERT, UPDATE ON public.borrow_requests FROM authenticated;
GRANT INSERT (id, user_id, student_id, purpose, project_name, course_code, required_date,
    expected_return_date, notes, status) ON public.borrow_requests TO authenticated;
GRANT UPDATE (status, updated_at) ON public.borrow_requests TO authenticated;

ALTER TABLE public.borrow_requests ADD CONSTRAINT matching_borrower_ids
    CHECK (user_id = student_id) NOT VALID;

REVOKE INSERT, UPDATE, DELETE ON public.borrow_request_items FROM authenticated;
GRANT INSERT (request_id, component_id, quantity_requested)
    ON public.borrow_request_items TO authenticated;

CREATE FUNCTION public.lock_pending_request_for_item()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE parent_status public.borrow_status;
BEGIN
    SELECT status INTO parent_status FROM public.borrow_requests WHERE id = NEW.request_id FOR UPDATE;
    IF parent_status IS DISTINCT FROM 'pending'::public.borrow_status THEN
        RAISE EXCEPTION 'Items can only be added while the request is pending.';
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.lock_pending_request_for_item() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER lock_pending_request_for_item BEFORE INSERT ON public.borrow_request_items
    FOR EACH ROW EXECUTE FUNCTION public.lock_pending_request_for_item();

-- Staff edit catalog metadata directly. Stock and reorder changes use audited RPCs.
REVOKE UPDATE ON public.components FROM authenticated;
GRANT UPDATE (sku, name, description, category_id, storage_location_id, storage_location,
    manufacturer, manufacturer_part_number, package_type, is_consumable, unit_of_measurement,
    min_threshold, datasheet_url, image_url, is_active, updated_at)
    ON public.components TO authenticated;
REVOKE INSERT ON public.inventory_transactions FROM authenticated;

ALTER TABLE public.components ADD CONSTRAINT safe_datasheet_url
    CHECK (datasheet_url IS NULL OR datasheet_url = '' OR datasheet_url ~* '^https?://[^[:space:]]+$') NOT VALID;
ALTER TABLE public.components ADD CONSTRAINT safe_image_url
    CHECK (image_url IS NULL OR image_url = '' OR image_url ~* '^https?://[^[:space:]]+$') NOT VALID;
