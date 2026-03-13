-- 1. Ensure extensions are enabled (Must be done by Superuser/Dashboard)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Clean up any existing job with the same name to avoid duplicates
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'dispatch-risk-reports') THEN
        PERFORM cron.unschedule('dispatch-risk-reports');
    END IF;
END $$;

-- 3. Schedule the "Heartbeat" (Level 1 Dispatcher)
-- Runs every 5 minutes
-- It calls the 'dispatch-report-jobs' Edge Function
-- Note: Replace [YOUR_PROJECT_URL] and [SERVICE_ROLE_KEY] with actual values in production deployment script.
-- For this migration file, we use placeholders or assume they are injected via env vars if running via CLI.
-- Since SQL cannot easily read env vars directly here without tool support, 
-- we will document that this needs to be run with actual values.

-- Example Command:
/*
SELECT cron.schedule(
    'dispatch-risk-reports',
    '*\5 * * * *', -- Every 5 minutes
    $$
    SELECT net.http_post(
        url:='https://whdlersinwbkeiudhdrj.supabase.co/functions/v1/dispatch-report-jobs',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer SERVICE_ROLE_KEY"}'::jsonb,
        body:='{}'::jsonb
    ) as request_id;
    $$
);
*/

-- For now, we create a helper function that can be called easily with the key
CREATE OR REPLACE FUNCTION public.enable_report_scheduler(service_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Unschedule first
    PERFORM cron.unschedule('dispatch-risk-reports');
    
    -- Schedule new
    PERFORM cron.schedule(
        'dispatch-risk-reports',
        '*/5 * * * *',
        format(
            'SELECT net.http_post(
                url:=''https://whdlersinwbkeiudhdrj.supabase.co/functions/v1/dispatch-report-jobs'',
                headers:=''{"Content-Type": "application/json", "Authorization": "Bearer %s"}''::jsonb,
                body:=''{}''::jsonb
            ) as request_id;',
            service_key
        )
    );
END;
$$;
