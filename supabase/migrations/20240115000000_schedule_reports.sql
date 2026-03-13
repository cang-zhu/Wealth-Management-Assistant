-- Enable pg_cron extension if not already enabled
-- Note: This usually requires superuser or specific Supabase dashboard toggle
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create a table to track scheduled report jobs status
CREATE TABLE IF NOT EXISTS public.report_generation_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scheduled_time TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Function to trigger report generation for users who scheduled for the current time window
CREATE OR REPLACE FUNCTION public.trigger_scheduled_reports()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    current_time_window TIME;
BEGIN
    -- Get current time rounded to nearest 5 mins or just use HH:MM
    current_time_window := date_trunc('minute', now())::time;

    -- In MVP, we might just insert 'pending' report records for all eligible users
    -- The frontend or a worker script would then pick these up and process them
    -- But since we are moving to backend-driven AI, we can invoke an Edge Function here.
    
    -- For now, let's just log that we would trigger reports for users with report_time <= now
    -- Ideally, we call an HTTP endpoint (Edge Function) that handles the AI workflow
    
    -- Example logic: Find users who want reports now
    -- FOR r IN SELECT id FROM users WHERE report_time = current_time_window LOOP
    --   PERFORM net.http_post(
    --      url := 'https://PROJECT_REF.functions.supabase.co/generate-report',
    --      body := jsonb_build_object('user_id', r.id)
    --   );
    -- END LOOP;
    
    -- Since we don't have Edge Functions set up in this context yet, we'll leave a placeholder comment.
    -- REAL IMPLEMENTATION for this environment:
    -- We can rely on the frontend "Monitor" page or a dedicated admin page to poll for 'pending' jobs if we don't have a backend worker.
    -- OR better: We assume there's an external cron hitting an API.
    
    NULL; -- No-op for now until Edge Function is ready
END;
$$;

-- Schedule the job to run every 5 minutes (Cron syntax)
-- SELECT cron.schedule('generate_reports_5min', '*/5 * * * *', 'SELECT public.trigger_scheduled_reports()');
