-- Add risk_profile_config column to users table to store detailed risk preferences
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS risk_profile_config JSONB DEFAULT '{}'::jsonb;

-- Comment on column
COMMENT ON COLUMN public.users.risk_profile_config IS 'Stores detailed risk factor preferences (1-5 scale) and boolean flags';
