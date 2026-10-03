alter table public.shifts add column arrived_at timestamptz;
alter table public.colonies add column whatsapp_group text;

create or replace function public.mark_arrived(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.volunteer_id is distinct from auth.uid() then raise exception 'Solo puedes marcar tu propio turno'; end if;
  if s.date <> current_date then raise exception 'Solo puedes marcar el turno de hoy'; end if;
  update public.shifts set arrived_at = now() where id = _shift_id;
end $$;
revoke execute on function public.mark_arrived(uuid) from anon, public;
grant execute on function public.mark_arrived(uuid) to authenticated;

insert into public.user_colonies (user_id, colony_id)
select r.user_id, c.id from public.user_roles r cross join public.colonies c
where r.role = 'admin' on conflict do nothing;

create or replace function public.admins_join_new_colony()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_colonies (user_id, colony_id)
  select user_id, new.id from public.user_roles where role = 'admin' on conflict do nothing;
  return new;
end $$;
create trigger colonies_add_admins after insert on public.colonies
for each row execute function public.admins_join_new_colony();

create or replace function public.admin_join_all_colonies()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'admin' then
    insert into public.user_colonies (user_id, colony_id)
    select new.user_id, id from public.colonies on conflict do nothing;
  end if;
  return new;
end $$;
create trigger user_roles_admin_colonies after insert on public.user_roles
for each row execute function public.admin_join_all_colonies();