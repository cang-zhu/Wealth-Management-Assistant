
-- Drop the unique constraint on (user_id, report_date) to allow multiple reports per day
ALTER TABLE public.risk_reports 
DROP CONSTRAINT IF EXISTS risk_reports_user_id_report_date_key;

-- Add an index on created_at for faster retrieval of the latest report
CREATE INDEX IF NOT EXISTS idx_risk_reports_created_at ON public.risk_reports(created_at DESC);
