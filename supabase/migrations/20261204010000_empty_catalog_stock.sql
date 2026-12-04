-- New catalog records start empty. Staff record initial stock using the receipt RPC.
CREATE FUNCTION public.require_empty_catalog_stock()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    IF current_user = 'authenticated' AND (
        NEW.quantity_on_hand <> 0 OR NEW.quantity_reserved <> 0
        OR NEW.available_quantity <> 0 OR NEW.total_quantity <> 0 OR NEW.reserved_quantity <> 0
        OR NEW.reorder_status IS NOT NULL OR NEW.reorder_revision <> 0
    ) THEN
        RAISE EXCEPTION 'Create the component with zero stock, then record a stock receipt.';
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.require_empty_catalog_stock() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER require_empty_catalog_stock BEFORE INSERT ON public.components
    FOR EACH ROW EXECUTE FUNCTION public.require_empty_catalog_stock();
