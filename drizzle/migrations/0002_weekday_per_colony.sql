ALTER TABLE public.user_colonies ADD COLUMN shift_weekday smallint;
UPDATE public.user_colonies uc SET shift_weekday = p.shift_weekday FROM public.profiles p WHERE p.id = uc.user_id AND p.shift_weekday IS NOT NULL;
COMMENT ON COLUMN public.profiles.shift_weekday IS 'DEPRECATED: replaced by user_colonies.shift_weekday (per-colony weekday)';