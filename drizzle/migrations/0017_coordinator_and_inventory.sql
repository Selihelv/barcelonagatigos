CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'coordinator')
$$;

CREATE OR REPLACE FUNCTION public.is_member(_colony_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'coordinator') or exists (
    select 1 from public.user_colonies uc join public.profiles p on p.id = uc.user_id
    where uc.user_id = auth.uid() and uc.colony_id = _colony_id and p.active
  )
$$;

CREATE TABLE public.colony_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  colony_id uuid NOT NULL REFERENCES public.colonies(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'other',
  unit text NOT NULL DEFAULT 'unidades',
  quantity numeric NOT NULL DEFAULT 0,
  min_quantity numeric NOT NULL DEFAULT 0,
  notes text,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX colony_inventory_colony_idx ON public.colony_inventory(colony_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.colony_inventory TO authenticated;
GRANT ALL ON public.colony_inventory TO service_role;
ALTER TABLE public.colony_inventory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "inventory read" ON public.colony_inventory FOR SELECT TO authenticated USING (public.is_member(colony_id));
CREATE POLICY "inventory manager insert" ON public.colony_inventory FOR INSERT TO authenticated WITH CHECK (public.is_manager());
CREATE POLICY "inventory manager delete" ON public.colony_inventory FOR DELETE TO authenticated USING (public.is_manager());
CREATE POLICY "inventory update" ON public.colony_inventory FOR UPDATE TO authenticated
  USING (public.is_manager() OR public.is_on_shift_today(colony_id))
  WITH CHECK (public.is_manager() OR public.is_on_shift_today(colony_id));

CREATE OR REPLACE FUNCTION public.inventory_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if new.quantity < 0 then new.quantity := 0; end if;
  if not public.is_manager() and (new.name is distinct from old.name or new.category is distinct from old.category
     or new.unit is distinct from old.unit or new.min_quantity is distinct from old.min_quantity
     or new.colony_id is distinct from old.colony_id) then
    raise exception 'Solo la coordinación puede cambiar los datos del artículo';
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end $$;
CREATE TRIGGER colony_inventory_guard BEFORE UPDATE ON public.colony_inventory FOR EACH ROW EXECUTE FUNCTION public.inventory_guard();

COMMENT ON TABLE public.colony_supplies IS 'DEPRECATED: replaced by colony_inventory';