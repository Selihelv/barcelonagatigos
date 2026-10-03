create or replace function public.request_replacement(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  if exists (select 1 from public.profiles p where p.id = auth.uid() and (p.removed or p.deleted_at is not null or not p.active)) then
    raise exception 'Tu cuenta ya no está activa';
  end if;
  select * into s from public.shifts where id = _shift_id for update;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.volunteer_id is distinct from auth.uid() then raise exception 'Solo puedes liberar tus propios turnos'; end if;
  if s.status not in ('scheduled','covered') then raise exception 'Este turno no se puede liberar'; end if;
  update public.shifts set status = 'needs_replacement',
    original_volunteer_id = coalesce(original_volunteer_id, volunteer_id)
  where id = _shift_id;
  insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, changed_by)
  values (_shift_id, s.colony_id, 'needs_replacement', s.volunteer_id, auth.uid());
end $$;

create or replace function public.cover_shift(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  if exists (select 1 from public.profiles p where p.id = auth.uid() and (p.removed or p.deleted_at is not null or not p.active)) then
    raise exception 'Tu cuenta ya no está activa';
  end if;
  select * into s from public.shifts where id = _shift_id for update;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if not exists (select 1 from public.user_colonies uc join public.profiles p on p.id = uc.user_id
    where uc.user_id = auth.uid() and uc.colony_id = s.colony_id and p.active and not p.removed) then
    raise exception 'No perteneces a esta colonia';
  end if;
  if s.status <> 'needs_replacement' then raise exception 'Este turno ya no necesita sustituto'; end if;
  if s.volunteer_id = auth.uid() then raise exception 'No puedes cubrir tu propio turno'; end if;
  update public.shifts set status = 'covered', volunteer_id = auth.uid(), replacement_volunteer_id = auth.uid()
  where id = _shift_id;
  insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, replacement_volunteer_id, changed_by)
  values (_shift_id, s.colony_id, 'covered', s.original_volunteer_id, auth.uid(), auth.uid());
end $$;

revoke execute on function public.request_replacement(uuid) from anon, public;
grant execute on function public.request_replacement(uuid) to authenticated;
revoke execute on function public.cover_shift(uuid) from anon, public;
grant execute on function public.cover_shift(uuid) to authenticated;