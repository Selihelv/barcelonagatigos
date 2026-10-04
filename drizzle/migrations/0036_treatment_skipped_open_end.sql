ALTER TABLE public.treatment_doses ADD COLUMN IF NOT EXISTS skipped boolean NOT NULL DEFAULT false;
GRANT UPDATE ON public.treatment_doses TO authenticated;
CREATE POLICY "dose update" ON public.treatment_doses FOR UPDATE TO authenticated USING (public.is_on_shift_today(colony_id) OR public.is_manager()) WITH CHECK ((public.is_on_shift_today(colony_id) OR public.is_manager()) AND given_by = auth.uid());
ALTER TABLE public.cat_treatments ALTER COLUMN end_date DROP NOT NULL;