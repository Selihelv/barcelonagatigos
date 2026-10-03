ALTER TABLE public.colonies
ADD COLUMN IF NOT EXISTS welcome_message text;

COMMENT ON COLUMN public.colonies.welcome_message IS 'Mensaje personalizado mostrado debajo del nombre de la colonia en Hoy.';