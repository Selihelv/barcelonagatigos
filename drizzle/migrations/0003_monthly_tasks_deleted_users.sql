ALTER TABLE public.tasks ADD COLUMN frequency text NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily','monthly'));
ALTER TABLE public.profiles ADD COLUMN deleted_at timestamptz;
DROP POLICY "profiles read" ON public.profiles;
CREATE POLICY "profiles read" ON public.profiles FOR SELECT TO authenticated
  USING ((id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role) OR shares_colony(id) OR deleted_at IS NOT NULL);