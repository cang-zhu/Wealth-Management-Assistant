-- Add data_collection_consent column to users table
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS data_collection_consent BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.users.data_collection_consent IS 'User consent for collecting behavioral data for AI analysis';

-- Create a table for logging user actions
CREATE TABLE public.user_action_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    action_type VARCHAR(50) NOT NULL, -- e.g., 'page_view', 'trade', 'login', 'report_view'
    action_details JSONB, -- Structured details (e.g., fund_code, duration, amount)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.user_action_logs ENABLE ROW LEVEL SECURITY;

-- Policy: Users can insert their own logs (implicitly via backend or explicit policy if direct)
-- Ideally, logs are inserted by backend functions to ensure integrity, but for MVP frontend can insert.
CREATE POLICY "Users can insert own logs" 
    ON public.user_action_logs FOR INSERT 
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own logs" 
    ON public.user_action_logs FOR SELECT 
    USING (auth.uid() = user_id);
