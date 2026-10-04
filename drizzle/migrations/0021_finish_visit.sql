ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS completed_at timestamptz;

CREATE OR REPLACE FUNCTION public.finish_visit(_shift_id uuid, _reopen boolean DEFAULT false)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = _shift_id;
  if s.id is null then raise exception 'Turno no encontrado'; end if;
  if s.volunteer_id is distinct from auth.uid() and not public.has_role(auth.uid(),'admin') then
    raise exception 'Solo puedes terminar tu propio turno';
  end if;
  if s.arrived_at is null and not _reopen then raise exception 'Primero registra la llegada'; end if;
  update public.shifts set completed_at = case when _reopen then null else now() end where id = _shift_id;
end $$;