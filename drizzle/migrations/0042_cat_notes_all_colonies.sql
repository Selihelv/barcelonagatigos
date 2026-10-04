DROP POLICY IF EXISTS "cat notes insert" ON public.cat_notes;
CREATE POLICY "cat notes insert" ON public.cat_notes FOR INSERT TO authenticated WITH CHECK (
  public.is_member(colony_id) AND created_by = auth.uid()
  AND (body IS NOT NULL OR photo_url IS NOT NULL)
  AND (body IS NULL OR char_length(body) <= 1000)
  AND EXISTS (SELECT 1 FROM public.colony_cats k WHERE k.id = cat_id AND k.colony_id = cat_notes.colony_id)
);