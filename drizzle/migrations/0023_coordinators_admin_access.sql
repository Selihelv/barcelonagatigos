DROP POLICY IF EXISTS "profiles read" ON public.profiles;
CREATE POLICY "profiles read" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin')
    OR (NOT removed AND (public.is_manager() OR public.shares_colony(id) OR deleted_at IS NOT NULL
      OR public.has_role(id, 'admin') OR public.has_role(id, 'coordinator'))));

DROP POLICY IF EXISTS "roles read" ON public.user_roles;
CREATE POLICY "roles read" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_manager());

CREATE POLICY "colonies coordinator update" ON public.colonies FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'coordinator')) WITH CHECK (public.has_role(auth.uid(), 'coordinator'));