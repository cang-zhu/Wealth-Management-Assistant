-- Enable RLS for missing tables to resolve Supabase security warnings
ALTER TABLE public.report_generation_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhooks ENABLE ROW LEVEL SECURITY;

-- The policies for these tables were already defined in 20260314000000_strict_permissions.sql
-- but they were ineffective because RLS was not enabled.
-- Now that RLS is enabled, only admins can access them, preventing unauthorized access.
