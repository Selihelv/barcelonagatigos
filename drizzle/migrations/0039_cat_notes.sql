CREATE TABLE public.cat_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  colony_id uuid NOT NULL REFERENCES public.colonies(id) ON DELETE CASCADE,
  cat_id uuid NOT NULL REFERENCES public.colony_cats(id) ON DELETE CASCADE,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  body text,
  photo_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cat_notes_cat_idx ON public.cat_notes(cat_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.cat_notes TO authenticated;
GRANT ALL ON public.cat_notes TO service_role;
ALTER TABLE public.cat_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cat notes read" ON public.cat_notes FOR SELECT TO authenticated USING (public.is_member(colony_id));
CREATE POLICY "cat notes insert" ON public.cat_notes FOR INSERT TO authenticated WITH CHECK (
  public.is_member(colony_id) AND created_by = auth.uid()
  AND (body IS NOT NULL OR photo_url IS NOT NULL)
  AND (body IS NULL OR char_length(body) <= 1000)
  AND EXISTS (SELECT 1 FROM public.colonies c WHERE c.id = colony_id AND lower(trim(c.name)) LIKE 'salem%')
  AND EXISTS (SELECT 1 FROM public.colony_cats k WHERE k.id = cat_id AND k.colony_id = cat_notes.colony_id)
);
CREATE POLICY "cat notes delete" ON public.cat_notes FOR DELETE TO authenticated USING (created_by = auth.uid() OR public.is_manager());