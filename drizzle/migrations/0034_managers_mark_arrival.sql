create or replace function public.mark_arrived(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.volunteer_id is distinct from auth.uid() and not public.is_manager() then raise exception 'Solo puedes marcar tu propio turno'; end if;
  if s.date <> current_date then raise exception 'Solo puedes marcar el turno de hoy'; end if;
  update public.shifts set arrived_at = now() where id = _shift_id;
end $$;

create or replace function public.cancel_arrival(_shift_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.volunteer_id is distinct from auth.uid() and not public.is_manager() then
    raise exception 'Solo puedes deshacer tu propia llegada';
  end if;
  if s.date <> current_date then raise exception 'Solo se puede deshacer la llegada de hoy'; end if;
  if s.completed_at is not null then raise exception 'La visita ya está terminada'; end if;
  update public.shifts set arrived_at = null where id = _shift_id;
end $$;

CREATE OR REPLACE FUNCTION public.finish_visit(_shift_id uuid, _reopen boolean DEFAULT false)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.volunteer_id is distinct from auth.uid() and not public.is_manager() then
    raise exception 'Solo puedes terminar tu propio turno';
  end if;
  if s.arrived_at is null and not _reopen then raise exception 'Primero registra la llegada'; end if;
  update public.shifts set completed_at = case when _reopen then null else now() end where id = _shift_id;
end $$;