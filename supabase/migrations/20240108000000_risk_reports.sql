-- Create Risk Reports Table to store the structured output from AI Agents
CREATE TABLE public.risk_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    report_date DATE NOT NULL,
    
    -- Risk Score (Workflow B output)
    total_risk_score DECIMAL(5,2), -- 0-100
    risk_level VARCHAR(20), -- Low, Medium, High
    
    -- Detailed Report Content (Workflow A output)
    -- Stored as JSONB to allow flexible structure from different agents
    -- Structure: {
    --   macro: { summary: "...", details: "..." },
    --   industry: { ... },
    --   manager: { ... },
    --   sentiment: { ... },
    --   synthesis: { ... }
    -- }
    content JSONB,
    
    -- Metadata
    is_premium_report BOOLEAN DEFAULT false, -- Whether it went through the full premium workflow
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(user_id, report_date)
);

-- Enable RLS
ALTER TABLE public.risk_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own risk reports" 
    ON public.risk_reports FOR SELECT 
    USING (auth.uid() = user_id);

-- Policy for service role (backend) to insert/update is implicit (bypass RLS)
