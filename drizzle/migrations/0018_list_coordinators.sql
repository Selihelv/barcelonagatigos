CREATE OR REPLACE FUNCTION public.list_coordinators()
RETURNS TABLE(id uuid, name text, phone text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select p.id, p.name, p.phone from public.profiles p
  join public.user_roles r on r.user_id = p.id and r.role = 'coordinator'
  where auth.uid() is not null and p.active and not p.removed and p.deleted_at is null
  order by p.name
$$;
REVOKE ALL ON FUNCTION public.list_coordinators() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.list_coordinators() TO authenticated;