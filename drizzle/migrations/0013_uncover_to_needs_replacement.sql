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
  update public.shifts set status = 'needs_replacement', volunteer_id = s.original_volunteer_id,
    replacement_volunteer_id = null, original_volunteer_id = s.original_volunteer_id, arrived_at = null
  where id = _shift_id;
  insert into public.shift_changes (shift_id, colony_id, action, original_volunteer_id, replacement_volunteer_id, changed_by)
  values (_shift_id, s.colony_id, 'uncovered', s.original_volunteer_id, auth.uid(), auth.uid());
  insert into public.notifications (user_id, colony_id, shift_id, title, body)
  values (s.original_volunteer_id, s.colony_id, s.id,
    coalesce((select name from public.profiles where id = auth.uid()), 'Tu sustituto') || ' ya no puede cubrir tu turno',
    'El turno del ' || to_char(s.date, 'DD/MM/YYYY') || ' vuelve a buscar sustituto.');
end $$;
revoke execute on function public.uncover_shift(uuid) from anon, public;
grant execute on function public.uncover_shift(uuid) to authenticated;