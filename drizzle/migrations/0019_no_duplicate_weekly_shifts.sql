create or replace function public.set_my_shift_weekday(_colony_id uuid, _weekday smallint)
returns void language plpgsql security definer set search_path = public as $$
declare first_day date; i int; d date;
begin
  if not exists (select 1 from public.user_colonies where user_id = auth.uid() and colony_id = _colony_id) then
    raise exception 'No perteneces a esta colonia';
  end if;
  if _weekday is not null and (_weekday < 0 or _weekday > 6) then raise exception 'Día no válido'; end if;
  update public.user_colonies set shift_weekday = _weekday where user_id = auth.uid() and colony_id = _colony_id;
  delete from public.shifts where volunteer_id = auth.uid() and colony_id = _colony_id
    and status = 'scheduled' and date >= current_date;
  if _weekday is null then return; end if;
  first_day := current_date + ((_weekday + 1 - extract(isodow from current_date)::int + 7) % 7);
  for i in 0..25 loop
    d := first_day + i * 7;
    if not exists (select 1 from public.shifts where colony_id = _colony_id and date = d and status <> 'cancelled'
      and (volunteer_id = auth.uid() or original_volunteer_id = auth.uid())) then
      insert into public.shifts (colony_id, date, volunteer_id, original_volunteer_id)
      values (_colony_id, d, auth.uid(), auth.uid());
    end if;
  end loop;
end $$;