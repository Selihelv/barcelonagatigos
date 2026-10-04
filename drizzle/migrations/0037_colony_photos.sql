CREATE TABLE public.colony_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  colony_id uuid NOT NULL REFERENCES public.colonies(id) ON DELETE CASCADE,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  photo_url text NOT NULL,
  caption text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX colony_photos_colony_created ON public.colony_photos (colony_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.colony_photos TO authenticated;
GRANT ALL ON public.colony_photos TO service_role;
ALTER TABLE public.colony_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "photos read" ON public.colony_photos FOR SELECT TO authenticated USING (public.is_member(colony_id));
CREATE POLICY "photos insert" ON public.colony_photos FOR INSERT TO authenticated
  WITH CHECK (public.is_member(colony_id) AND created_by = auth.uid() AND (caption IS NULL OR length(caption) <= 200));
CREATE POLICY "photos delete" ON public.colony_photos FOR DELETE TO authenticated
  USING (public.is_member(colony_id) AND (created_by = auth.uid() OR public.is_manager()));
CREATE POLICY "visit photos delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'incident-photos' AND (storage.foldername(name))[2] = 'visits'
    AND public.is_member(((storage.foldername(name))[1])::uuid)
    AND (owner = auth.uid() OR public.is_manager()));