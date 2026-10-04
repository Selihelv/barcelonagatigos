DROP POLICY IF EXISTS "profiles read" ON public.profiles;
CREATE POLICY "profiles read" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin')
    OR (NOT removed AND (public.is_manager() OR public.shares_colony(id) OR deleted_at IS NOT NULL)));

DROP POLICY IF EXISTS "incidents admin update" ON public.incidents;
CREATE POLICY "incidents manager update" ON public.incidents FOR UPDATE TO authenticated
  USING (public.is_manager()) WITH CHECK (public.is_manager());

CREATE OR REPLACE FUNCTION public.notify_urgent_incident()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare cname text;
begin
  if new.priority <> 'urgent' then return new; end if;
  select name into cname from public.colonies where id = new.colony_id;
  insert into public.notifications (user_id, colony_id, title, body)
    select distinct p.id, new.colony_id, '🚨 Incidencia urgente en ' || coalesce(cname,'la colonia'), new.title
    from public.profiles p join public.user_roles r on r.user_id = p.id
    where r.role in ('admin','coordinator') and p.active and not p.removed and p.deleted_at is null
      and p.id is distinct from new.reported_by;
  return new;
end $$;
DROP TRIGGER IF EXISTS incidents_urgent_notify ON public.incidents;
CREATE TRIGGER incidents_urgent_notify AFTER INSERT ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.notify_urgent_incident();