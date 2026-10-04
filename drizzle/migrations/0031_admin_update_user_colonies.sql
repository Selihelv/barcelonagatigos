GRANT UPDATE ON public.user_colonies TO authenticated;
CREATE POLICY "uc admin update" ON public.user_colonies FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));