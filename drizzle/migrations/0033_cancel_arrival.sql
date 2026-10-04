create or replace function public.cancel_arrival(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.volunteer_id is distinct from auth.uid() and not public.has_role(auth.uid(), 'admin') then
    raise exception 'Solo puedes deshacer tu propia llegada';
  end if;
  if s.date <> current_date then raise exception 'Solo se puede deshacer la llegada de hoy'; end if;
  if s.completed_at is not null then raise exception 'La visita ya está terminada'; end if;
  update public.shifts set arrived_at = null where id = _shift_id;
end $$;
revoke execute on function public.cancel_arrival(uuid) from anon, public;
grant execute on function public.cancel_arrival(uuid) to authenticated;