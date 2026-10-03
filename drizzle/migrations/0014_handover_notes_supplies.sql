CREATE TABLE public.colony_notes (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '48 hours')
);
GRANT SELECT, INSERT, DELETE ON public.colony_notes TO authenticated;
GRANT ALL ON public.colony_notes TO service_role;
ALTER TABLE public.colony_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notes read" ON public.colony_notes FOR SELECT TO authenticated USING (public.is_member(colony_id));
CREATE POLICY "notes insert" ON public.colony_notes FOR INSERT TO authenticated WITH CHECK (public.is_member(colony_id) AND author_id = auth.uid() AND length(body) between 1 and 500);
CREATE POLICY "notes delete" ON public.colony_notes FOR DELETE TO authenticated USING (author_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE INDEX colony_notes_colony_idx ON public.colony_notes(colony_id, created_at desc);

CREATE TABLE public.colony_supplies (
  colony_id uuid not null references public.colonies(id) on delete cascade,
  item text not null,
  level text not null default 'ok',
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (colony_id, item),
  constraint supplies_item check (item in ('dry_food','wet_food','water','litter')),
  constraint supplies_level check (level in ('ok','low','out'))
);
GRANT SELECT, INSERT, UPDATE ON public.colony_supplies TO authenticated;
GRANT ALL ON public.colony_supplies TO service_role;
ALTER TABLE public.colony_supplies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "supplies read" ON public.colony_supplies FOR SELECT TO authenticated USING (public.is_member(colony_id));
CREATE POLICY "supplies insert" ON public.colony_supplies FOR INSERT TO authenticated WITH CHECK (public.is_member(colony_id) AND updated_by = auth.uid());
CREATE POLICY "supplies update" ON public.colony_supplies FOR UPDATE TO authenticated USING (public.is_member(colony_id)) WITH CHECK (public.is_member(colony_id) AND updated_by = auth.uid());