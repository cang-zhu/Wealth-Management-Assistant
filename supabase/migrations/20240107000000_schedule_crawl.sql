-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Safely unschedule old job if exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'daily-fund-crawl') THEN
        PERFORM cron.unschedule('daily-fund-crawl');
    END IF;
END $$;

-- Schedule daily crawl job at 22:00, 23:00, 00:00 (Beijing Time) -> 14:00, 15:00, 16:00 UTC
-- IMPORTANT: This is a template. You must replace <YOUR_PROJECT_REF> and <YOUR_SERVICE_ROLE_KEY> 
-- with your actual Supabase project reference and service role key before applying this migration.
-- NEVER commit the actual key to version control.
SELECT cron.schedule(
    'daily-fund-crawl', -- Job name
    '0 14,15,16 * * *', -- Cron expression
    $$
    SELECT net.http_post(
        url:='https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/crawl-eastmoney-funds',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer <YOUR_SERVICE_ROLE_KEY>"}'::jsonb
    ) as request_id;
    $$
);
