ALTER TABLE public.components
    ADD COLUMN reorder_status text CHECK (reorder_status IN ('to_order', 'ordered', 'received')),
    ADD COLUMN reorder_revision integer NOT NULL DEFAULT 0;

CREATE VIEW public.component_reorder_list WITH (security_invoker = true) AS
SELECT c.*
FROM public.components c
WHERE (public.is_admin() OR public.is_lab_assistant())
  AND ((c.is_active AND c.available_quantity <= c.min_threshold) OR c.reorder_status IS NOT NULL);

REVOKE ALL ON public.component_reorder_list FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.component_reorder_list TO authenticated;

CREATE FUNCTION public.advance_component_reorder(
    p_component_id uuid, p_revision integer, p_status text,
    p_quantity integer DEFAULT NULL, p_reference text DEFAULT NULL, p_notes text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    current_row public.components%ROWTYPE;
BEGIN
    IF auth.uid() IS NULL OR NOT (public.is_admin() OR public.is_lab_assistant()) THEN
        RAISE EXCEPTION 'Only lab assistants and administrators can manage reorders.';
    END IF;
    SELECT * INTO STRICT current_row FROM public.components WHERE id = p_component_id FOR UPDATE;
    IF current_row.reorder_revision IS DISTINCT FROM p_revision THEN
        RAISE EXCEPTION 'This reorder has changed. Refresh the list before continuing.';
    END IF;
    IF p_status = 'received' AND current_row.reorder_status = 'ordered' THEN
        PERFORM public.record_stock_receipt(p_component_id, p_quantity, p_reference, p_notes);
    ELSIF p_status = 'ordered' AND current_row.reorder_status = 'to_order' THEN
        NULL;
    ELSIF p_status = 'to_order' AND (current_row.reorder_status IS NULL OR current_row.reorder_status = 'received')
          AND current_row.is_active AND current_row.available_quantity <= current_row.min_threshold THEN
        NULL;
    ELSE
        RAISE EXCEPTION 'This reorder transition is unavailable. Refresh the list.';
    END IF;
    UPDATE public.components SET reorder_status = p_status, reorder_revision = reorder_revision + 1
    WHERE id = p_component_id;
END $$;
REVOKE ALL ON FUNCTION public.advance_component_reorder(uuid, integer, text, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.advance_component_reorder(uuid, integer, text, integer, text, text) TO authenticated;
