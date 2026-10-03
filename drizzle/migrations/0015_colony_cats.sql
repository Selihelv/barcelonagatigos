CREATE TABLE public.colony_cats (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  name text not null,
  photo_url text,
  sterilized boolean not null default false,
  gender text not null default 'unknown',
  status text not null default 'resident',
  color_pattern text,
  notes text,
  created_at timestamptz not null default now(),
  constraint cats_gender check (gender in ('male','female','unknown')),
  constraint cats_status check (status in ('resident','treatment','adopted','missing'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.colony_cats TO authenticated;
GRANT ALL ON public.colony_cats TO service_role;
ALTER TABLE public.colony_cats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cats read" ON public.colony_cats FOR SELECT TO authenticated USING (public.is_member(colony_id));
CREATE POLICY "cats admin all" ON public.colony_cats FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX colony_cats_colony_idx ON public.colony_cats(colony_id, name);