-- Create a table to store granular AI process logs
CREATE TABLE public.ai_analysis_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_id UUID REFERENCES public.risk_reports(id) ON DELETE CASCADE,
    agent_name VARCHAR(50) NOT NULL, -- e.g., 'Macro Agent', 'Master Agent'
    step_name VARCHAR(100), -- e.g., 'Data Fetching', 'Prompt Generation', 'Reasoning'
    input_context TEXT, -- The prompt or context provided to the agent (truncated if needed)
    output_content TEXT, -- The raw output from the agent
    log_level VARCHAR(20) DEFAULT 'info', -- 'info', 'warn', 'error'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.ai_analysis_logs ENABLE ROW LEVEL SECURITY;

-- Allow users to view logs for their own reports
CREATE POLICY "Users can view own analysis logs" 
    ON public.ai_analysis_logs FOR SELECT 
    USING (
        EXISTS (
            SELECT 1 FROM public.risk_reports 
            WHERE risk_reports.id = ai_analysis_logs.report_id 
            AND risk_reports.user_id = auth.uid()
        )
    );

-- Allow authenticated users (during report generation flow) to insert logs
-- Note: Ideally this is done by service role, but for MVP frontend-driven flow:
CREATE POLICY "Users can insert analysis logs" 
    ON public.ai_analysis_logs FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.risk_reports 
            WHERE risk_reports.id = ai_analysis_logs.report_id 
            AND risk_reports.user_id = auth.uid()
        )
    );
