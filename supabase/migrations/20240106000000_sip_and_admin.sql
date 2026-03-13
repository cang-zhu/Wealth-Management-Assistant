-- Add SIP (Systematic Investment Plan) Support
-- 1. Create SIP Plans Table
CREATE TABLE public.sip_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    fund_code VARCHAR(10) REFERENCES public.funds(code) ON DELETE CASCADE,
    amount DECIMAL(15,2) NOT NULL,
    cycle VARCHAR(20) NOT NULL CHECK (cycle IN ('daily', 'weekly', 'biweekly', 'monthly')),
    cycle_day INT, -- e.g., 1-28 for monthly, 1-7 for weekly (1=Monday)
    strategy VARCHAR(20) DEFAULT 'fixed_amount' CHECK (strategy IN ('fixed_amount', 'smart_valuation')),
    smart_config JSONB, -- For smart valuation strategy details
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed')),
    next_execution_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create SIP Execution Logs Table
CREATE TABLE public.sip_executions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    plan_id UUID REFERENCES public.sip_plans(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    execution_date DATE NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    shares DECIMAL(12,4),
    nav DECIMAL(10,4),
    status VARCHAR(20) CHECK (status IN ('pending', 'success', 'failed', 'skipped')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.sip_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sip_executions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can CRUD own SIP plans" ON public.sip_plans FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users can view own SIP executions" ON public.sip_executions FOR SELECT USING (auth.uid() = user_id);

-- 3. SQL to promote user to Admin (As requested)
-- We use a DO block to safely execute this one-time update
DO $$
BEGIN
    UPDATE public.users
    SET 
        role = 'admin',
        subscription_tier = 'premium_ii' -- Assuming this corresponds to 'p_II' requested
    WHERE email = 'cang31051080@gmail.com';
END $$;
