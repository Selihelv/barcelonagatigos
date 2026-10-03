ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS pending_access boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profiles.pending_access IS 'True when an administrator created the volunteer before creating login access.';