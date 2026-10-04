CREATE TABLE public.colony_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  colony_id uuid NOT NULL REFERENCES public.colonies(id) ON DELETE CASCADE,
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 300),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz
);
CREATE INDEX colony_alerts_colony_idx ON public.colony_alerts (colony_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.colony_alerts TO authenticated;
GRANT ALL ON public.colony_alerts TO service_role;
ALTER TABLE public.colony_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "alerts read" ON public.colony_alerts FOR SELECT TO authenticated USING (public.is_member(colony_id) OR public.is_manager());
CREATE POLICY "alerts insert" ON public.colony_alerts FOR INSERT TO authenticated WITH CHECK (public.is_manager() AND created_by = auth.uid() AND resolved_at IS NULL);
CREATE POLICY "alerts update" ON public.colony_alerts FOR UPDATE TO authenticated USING (public.is_manager()) WITH CHECK (public.is_manager());

CREATE OR REPLACE FUNCTION public.colony_alerts_limit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.colony_alerts WHERE colony_id = NEW.colony_id AND resolved_at IS NULL) >= 2 THEN
    RAISE EXCEPTION 'Máximo 2 avisos activos por colonia';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER colony_alerts_limit BEFORE INSERT ON public.colony_alerts FOR EACH ROW EXECUTE FUNCTION public.colony_alerts_limit();