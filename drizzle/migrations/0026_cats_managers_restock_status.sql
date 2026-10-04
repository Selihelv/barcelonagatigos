CREATE POLICY "cats manager all" ON public.colony_cats FOR ALL TO authenticated USING (public.is_manager()) WITH CHECK (public.is_manager());

ALTER TABLE public.colony_inventory
  ADD COLUMN IF NOT EXISTS restock_ordered boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS restock_ordered_by uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS restock_ordered_at timestamptz;

CREATE OR REPLACE FUNCTION public.inventory_restock_reset()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.quantity > NEW.min_quantity THEN
    NEW.restock_ordered := false;
    NEW.restock_ordered_by := null;
    NEW.restock_ordered_at := null;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER zz_inventory_restock_reset BEFORE UPDATE ON public.colony_inventory
FOR EACH ROW EXECUTE FUNCTION public.inventory_restock_reset();