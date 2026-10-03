create or replace function public.cover_shift(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id for update;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if not exists (select 1 from public.user_colonies uc join public.profiles p on p.id = uc.user_id
    where uc.user_id = auth.uid() and uc.colony_id = s.colony_id and p.active) then
    raise exception 'No perteneces a esta colonia';
  end if;
  if s.status <> 'needs_replacement' then raise exception 'Este turno ya no necesita sustituto'; end if;
  if coalesce(s.original_volunteer_id, s.volunteer_id) = auth.uid() then raise exception 'No puedes cubrir tu propio turno'; end if;
  if exists (select 1 from public.shifts o where o.colony_id = s.colony_id and o.date = s.date and o.id <> s.id
    and o.volunteer_id = auth.uid() and o.status in ('scheduled','covered')) then
    raise exception 'Ya tienes turno ese día en esta colonia';
  end if;
  update public.shifts set status = 'covered', volunteer_id = auth.uid(), replacement_volunteer_id = auth.uid()
  where id = _shift_id;
  insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, replacement_volunteer_id, changed_by)
  values (_shift_id, s.colony_id, 'covered', s.original_volunteer_id, auth.uid(), auth.uid());
end $$;

create or replace function public.uncover_shift(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id for update;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.status <> 'covered' or s.replacement_volunteer_id is distinct from auth.uid() or s.original_volunteer_id is null then
    raise exception 'Solo puedes cancelar sustituciones que hayas cubierto tú';
  end if;
  if s.date < current_date then raise exception 'Este turno ya ha pasado'; end if;
  update public.shifts set status = 'scheduled', volunteer_id = s.original_volunteer_id,
    replacement_volunteer_id = null, original_volunteer_id = null, arrived_at = null
  where id = _shift_id;
  insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, replacement_volunteer_id, changed_by)
  values (_shift_id, s.colony_id, 'uncovered', s.original_volunteer_id, auth.uid(), auth.uid());
  insert into public.notifications (user_id, colony_id, shift_id, title, body)
  values (s.original_volunteer_id, s.colony_id, s.id,
    coalesce((select name from public.profiles where id = auth.uid()), 'Tu sustituto') || ' ya no puede cubrir tu turno',
    'El turno del ' || to_char(s.date, 'DD/MM/YYYY') || ' vuelve a ser tuyo.');
end $$;
revoke execute on function public.uncover_shift(uuid) from anon, public;
grant execute on function public.uncover_shift(uuid) to authenticated;

create or replace function public.log_shift_admin_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, changed_by)
    values (new.id, new.colony_id, 'created', new.volunteer_id, auth.uid());
  elsif tg_op = 'UPDATE' then
    if new.status <> old.status and (new.status in ('needs_replacement','covered')
       or (old.status = 'covered' and new.status = 'scheduled')) then
      return new; -- logged by RPC
    end if;
    if new.volunteer_id is distinct from old.volunteer_id
       or (new.status = 'cancelled' and old.status <> 'cancelled')
       or new.date <> old.date or new.start_time <> old.start_time or new.end_time <> old.end_time then
      insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, replacement_volunteer_id, changed_by)
      values (new.id, new.colony_id, case when new.status='cancelled' then 'cancelled' else 'edited' end, old.volunteer_id, new.volunteer_id, auth.uid());
    end if;
  end if;
  return new;
end $$;

create or replace function public.is_on_shift_today(_colony_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shifts where colony_id = _colony_id and date = current_date
    and volunteer_id = auth.uid() and status in ('scheduled','covered'))
$$;
grant execute on function public.is_on_shift_today(uuid) to authenticated;

drop policy if exists "daily insert" on public.daily_tasks;
drop policy if exists "daily update" on public.daily_tasks;
create policy "daily insert" on public.daily_tasks for insert to authenticated
  with check (public.is_on_shift_today(colony_id) and exists (select 1 from public.tasks t where t.id = daily_tasks.task_id and t.colony_id = daily_tasks.colony_id));
create policy "daily update" on public.daily_tasks for update to authenticated
  using (public.is_on_shift_today(colony_id)) with check (public.is_on_shift_today(colony_id));