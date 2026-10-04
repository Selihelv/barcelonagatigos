CREATE OR REPLACE FUNCTION public.protect_profile_active()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if new.active is distinct from old.active and auth.uid() is not null
     and not public.has_role(auth.uid(),'admin')
     and not (public.has_role(auth.uid(),'coordinator') and not public.has_role(new.id,'admin') and new.id <> auth.uid()) then
    raise exception 'No puedes cambiar el estado de la cuenta';
  end if;
  return new;
end $function$;

CREATE POLICY "profiles coordinator update" ON public.profiles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'coordinator') AND NOT public.has_role(id,'admin') AND NOT removed)
  WITH CHECK (public.has_role(auth.uid(),'coordinator') AND NOT public.has_role(id,'admin'));

CREATE POLICY "uc coordinator insert" ON public.user_colonies FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'coordinator') AND NOT public.has_role(user_id,'admin') AND shift_weekday IS NULL);

CREATE POLICY "uc coordinator delete" ON public.user_colonies FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'coordinator') AND NOT public.has_role(user_id,'admin'));