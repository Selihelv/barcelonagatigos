ALTER TABLE public.colony_cats DROP CONSTRAINT IF EXISTS cats_status;
ALTER TABLE public.colony_cats ADD CONSTRAINT cats_status CHECK (status in ('resident','treatment','adopted','missing','deceased'));
ALTER TABLE public.colony_cats
  ADD COLUMN IF NOT EXISTS capture_date date,
  ADD COLUMN IF NOT EXISTS clinic text,
  ADD COLUMN IF NOT EXISTS sterilized_date date,
  ADD COLUMN IF NOT EXISTS release_date date,
  ADD COLUMN IF NOT EXISTS death_date date,
  ADD COLUMN IF NOT EXISTS death_cause text;

ALTER TABLE public.colonies ADD COLUMN IF NOT EXISTS guide text;

CREATE TABLE public.cat_treatments (
  id uuid primary key default gen_random_uuid(),
  colony_id uuid not null references public.colonies(id) on delete cascade,
  cat_id uuid not null references public.colony_cats(id) on delete cascade,
  description text not null,
  start_date date not null default current_date,
  end_date date not null default current_date,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cat_treatments TO authenticated;
GRANT ALL ON public.cat_treatments TO service_role;
ALTER TABLE public.cat_treatments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "treat read" ON public.cat_treatments FOR SELECT TO authenticated USING (public.is_member(colony_id));
CREATE POLICY "treat manager all" ON public.cat_treatments FOR ALL TO authenticated USING (public.is_manager()) WITH CHECK (public.is_manager());

CREATE TABLE public.treatment_doses (
  id uuid primary key default gen_random_uuid(),
  treatment_id uuid not null references public.cat_treatments(id) on delete cascade,
  colony_id uuid not null references public.colonies(id) on delete cascade,
  date date not null default current_date,
  given_by uuid references public.profiles(id),
  given_at timestamptz not null default now(),
  unique (treatment_id, date)
);
GRANT SELECT, INSERT, DELETE ON public.treatment_doses TO authenticated;
GRANT ALL ON public.treatment_doses TO service_role;
ALTER TABLE public.treatment_doses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dose read" ON public.treatment_doses FOR SELECT TO authenticated USING (public.is_member(colony_id));
CREATE POLICY "dose insert" ON public.treatment_doses FOR INSERT TO authenticated WITH CHECK ((public.is_on_shift_today(colony_id) OR public.is_manager()) AND given_by = auth.uid());
CREATE POLICY "dose delete" ON public.treatment_doses FOR DELETE TO authenticated USING (public.is_on_shift_today(colony_id) OR public.is_manager());