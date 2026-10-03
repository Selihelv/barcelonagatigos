ALTER TABLE public.colonies ADD COLUMN IF NOT EXISTS address text, ADD COLUMN IF NOT EXISTS cat_count integer;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS shift_weekday smallint CHECK (shift_weekday BETWEEN 0 AND 6);
COMMENT ON COLUMN public.profiles.shift_weekday IS '0=Monday .. 6=Sunday; weekly full-day shift';
ALTER TABLE public.shifts ALTER COLUMN start_time SET DEFAULT '00:00', ALTER COLUMN end_time SET DEFAULT '23:59';
COMMENT ON COLUMN public.shifts.start_time IS 'DEPRECATED: shifts are full days';
COMMENT ON COLUMN public.shifts.end_time IS 'DEPRECATED: shifts are full days';