ALTER TABLE public.user_colonies ADD COLUMN IF NOT EXISTS shift_weekdays smallint[] NOT NULL DEFAULT '{}';
UPDATE public.user_colonies SET shift_weekdays = ARRAY[shift_weekday] WHERE shift_weekday IS NOT NULL;
COMMENT ON COLUMN public.user_colonies.shift_weekday IS 'DEPRECATED: replaced by shift_weekdays (several weekly days); kept in sync with first day';

-- Only admins (or trusted server code) may set weekdays.
CREATE OR REPLACE FUNCTION public.guard_shift_weekdays()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF tg_op = 'INSERT' THEN
      NEW.shift_weekdays := '{}';
    ELSE
      NEW.shift_weekdays := OLD.shift_weekdays;
    END IF;
  END IF;
  NEW.shift_weekdays := COALESCE((SELECT array_agg(DISTINCT d ORDER BY d) FROM unnest(NEW.shift_weekdays) d WHERE d BETWEEN 0 AND 6), '{}');
  NEW.shift_weekday := NEW.shift_weekdays[1];
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS user_colonies_guard_weekdays ON public.user_colonies;
CREATE TRIGGER user_colonies_guard_weekdays BEFORE INSERT OR UPDATE ON public.user_colonies
  FOR EACH ROW EXECUTE FUNCTION public.guard_shift_weekdays();

-- Skip history entries for automatic recurring shift generation.
CREATE OR REPLACE FUNCTION public.log_shift_admin_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF tg_op = 'INSERT' THEN
    IF current_setting('app.auto_shift', true) = '1' THEN RETURN NEW; END IF;
    INSERT INTO public.shift_changes (shift_id, colony_id, action, original_volunteer_id, changed_by)
    VALUES (NEW.id, NEW.colony_id, 'created', NEW.volunteer_id, auth.uid());
  ELSIF tg_op = 'UPDATE' THEN
    IF NEW.status <> OLD.status AND (NEW.status IN ('needs_replacement','covered')
       OR (OLD.status = 'covered' AND NEW.status = 'scheduled')) THEN
      RETURN NEW;
    END IF;
    IF NEW.volunteer_id IS DISTINCT FROM OLD.volunteer_id
       OR (NEW.status = 'cancelled' AND OLD.status <> 'cancelled')
       OR NEW.date <> OLD.date OR NEW.start_time <> OLD.start_time OR NEW.end_time <> OLD.end_time THEN
      INSERT INTO public.shift_changes (shift_id, colony_id, action, original_volunteer_id, replacement_volunteer_id, changed_by)
      VALUES (NEW.id, NEW.colony_id, CASE WHEN NEW.status='cancelled' THEN 'cancelled' ELSE 'edited' END, OLD.volunteer_id, NEW.volunteer_id, auth.uid());
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- Top up recurring weekly shifts one year ahead, so fixed days never run out.
CREATE OR REPLACE FUNCTION public.ensure_recurring_shifts(_colony_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF NOT public.is_member(_colony_id) AND NOT public.is_manager() THEN RAISE EXCEPTION 'not allowed'; END IF;
  PERFORM set_config('app.auto_shift', '1', true);
  INSERT INTO public.shifts (colony_id, date, volunteer_id, original_volunteer_id)
  SELECT uc.colony_id, d::date, uc.user_id, uc.user_id
  FROM public.user_colonies uc
  JOIN public.profiles p ON p.id = uc.user_id AND p.active AND NOT p.removed
  CROSS JOIN generate_series(current_date, current_date + 365, interval '1 day') d
  WHERE uc.colony_id = _colony_id
    AND (extract(isodow FROM d)::int - 1) = ANY (uc.shift_weekdays)
    AND NOT EXISTS (SELECT 1 FROM public.shifts s WHERE s.colony_id = uc.colony_id AND s.date = d::date
      AND (s.volunteer_id = uc.user_id OR s.original_volunteer_id = uc.user_id));
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM set_config('app.auto_shift', '0', true);
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.ensure_recurring_shifts(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.ensure_recurring_shifts(uuid) TO authenticated;