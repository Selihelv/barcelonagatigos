create or replace function public.keep_my_shift(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id for update;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.status <> 'needs_replacement' then raise exception 'Este turno ya no busca sustituto'; end if;
  if s.volunteer_id is distinct from auth.uid() and not public.has_role(auth.uid(),'admin') then
    raise exception 'Solo puedes recuperar tus propios turnos';
  end if;
  if s.date < current_date then raise exception 'Este turno ya ha pasado'; end if;
  update public.shifts set status = 'scheduled' where id = _shift_id;
  insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, changed_by)
  values (_shift_id, s.colony_id, 'kept', s.volunteer_id, auth.uid());
end $$;
revoke execute on function public.keep_my_shift(uuid) from anon, public;
grant execute on function public.keep_my_shift(uuid) to authenticated;

create or replace function public.notify_low_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare cname text;
begin
  if new.quantity <= new.min_quantity and old.quantity > old.min_quantity then
    select name into cname from public.colonies where id = new.colony_id;
    insert into public.notifications (user_id, colony_id, title, body)
    select distinct r.user_id, new.colony_id,
      'Suministro bajo mínimos: ' || new.name,
      coalesce(cname,'Colonia') || ': quedan ' || new.quantity::text || ' ' || new.unit || ' (mínimo ' || new.min_quantity::text || ').'
    from public.user_roles r join public.profiles p on p.id = r.user_id
    where r.role in ('admin','coordinator') and p.active and not p.removed and p.deleted_at is null;
  end if;
  return new;
end $$;
create trigger colony_inventory_low_notify after update on public.colony_inventory
for each row execute function public.notify_low_stock();