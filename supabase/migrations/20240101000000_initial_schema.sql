
-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create users table (extends Supabase auth.users)
CREATE TABLE public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(100),
    role VARCHAR(20) DEFAULT 'normal' CHECK (role IN ('normal', 'advanced_i', 'advanced_ii', 'admin')),
    risk_preference VARCHAR(20) DEFAULT 'medium' CHECK (risk_preference IN ('conservative', 'medium', 'aggressive')),
    email_notifications BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create funds table
CREATE TABLE public.funds (
    code VARCHAR(10) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    fund_type VARCHAR(50) NOT NULL,
    management_company VARCHAR(100) NOT NULL,
    nav DECIMAL(10,4),
    total_assets DECIMAL(15,2),
    nav_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create fund_nav table
CREATE TABLE public.fund_nav (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fund_code VARCHAR(10) REFERENCES public.funds(code) ON DELETE CASCADE,
    nav DECIMAL(10,4) NOT NULL,
    change_rate DECIMAL(10,4),
    nav_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create fund_holdings table (stocks held by fund)
CREATE TABLE public.fund_holdings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fund_code VARCHAR(10) REFERENCES public.funds(code) ON DELETE CASCADE,
    stock_code VARCHAR(20),
    stock_name VARCHAR(100),
    holding_ratio DECIMAL(10,4),
    market_value DECIMAL(15,2),
    report_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user portfolios table
CREATE TABLE public.portfolios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL DEFAULT 'My Portfolio',
    total_value DECIMAL(15,2) DEFAULT 0,
    total_return DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create holdings table (user holdings)
CREATE TABLE public.holdings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    portfolio_id UUID REFERENCES public.portfolios(id) ON DELETE CASCADE,
    fund_code VARCHAR(10) REFERENCES public.funds(code) ON DELETE CASCADE,
    shares DECIMAL(12,4) NOT NULL,
    cost_price DECIMAL(10,4) NOT NULL,
    current_value DECIMAL(15,2) DEFAULT 0,
    return_rate DECIMAL(10,4) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, fund_code)
);

-- Create reports table
CREATE TABLE public.reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    report_date DATE NOT NULL,
    risk_score DECIMAL(5,2) CHECK (risk_score >= 0 AND risk_score <= 100),
    analysis_data JSONB NOT NULL,
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    email_sent BOOLEAN DEFAULT false,
    UNIQUE(user_id, report_date)
);

-- Create risk_analysis table
CREATE TABLE public.risk_analysis (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    report_id UUID REFERENCES public.reports(id) ON DELETE CASCADE,
    analysis_type VARCHAR(50),
    data JSONB,
    description TEXT,
    impact_score DECIMAL(5,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user_model_configs table
CREATE TABLE public.user_model_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    model_type VARCHAR(50) NOT NULL CHECK (model_type IN ('traditional', 'custom_api', 'agent')),
    api_config JSONB DEFAULT '{}',
    factor_weights JSONB DEFAULT '{"volatility": 0.4, "max_drawdown": 0.3, "sharpe_ratio": 0.2, "fund_size": 0.1}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, model_type)
);

-- Create user_agent_configs table
CREATE TABLE public.user_agent_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    agent_type VARCHAR(50) NOT NULL,
    workflow_config JSONB DEFAULT '{}',
    prompt_templates JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, agent_type)
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holdings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.risk_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_model_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_agent_configs ENABLE ROW LEVEL SECURITY;

-- Public tables (read-only for authenticated users, some public access)
ALTER TABLE public.funds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fund_nav ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fund_holdings ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Users: Users can read/update their own data
CREATE POLICY "Users can view own profile" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id);

-- Portfolios: Users can CRUD their own portfolios
CREATE POLICY "Users can view own portfolios" ON public.portfolios FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own portfolios" ON public.portfolios FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own portfolios" ON public.portfolios FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own portfolios" ON public.portfolios FOR DELETE USING (auth.uid() = user_id);

-- Holdings: Users can CRUD their own holdings
CREATE POLICY "Users can view own holdings" ON public.holdings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own holdings" ON public.holdings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own holdings" ON public.holdings FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own holdings" ON public.holdings FOR DELETE USING (auth.uid() = user_id);

-- Reports: Users can view their own reports
CREATE POLICY "Users can view own reports" ON public.reports FOR SELECT USING (auth.uid() = user_id);

-- Risk Analysis: Users can view analysis for their reports
CREATE POLICY "Users can view own risk analysis" ON public.risk_analysis FOR SELECT USING (
    report_id IN (SELECT id FROM public.reports WHERE user_id = auth.uid())
);

-- User Model Configs: Users can CRUD their own configs
CREATE POLICY "Users can view own model configs" ON public.user_model_configs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own model configs" ON public.user_model_configs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own model configs" ON public.user_model_configs FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own model configs" ON public.user_model_configs FOR DELETE USING (auth.uid() = user_id);

-- User Agent Configs: Users can CRUD their own agent configs
CREATE POLICY "Users can view own agent configs" ON public.user_agent_configs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own agent configs" ON public.user_agent_configs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own agent configs" ON public.user_agent_configs FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own agent configs" ON public.user_agent_configs FOR DELETE USING (auth.uid() = user_id);

-- Public Data Tables: Authenticated users can read
CREATE POLICY "Authenticated users can view funds" ON public.funds FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can view fund nav" ON public.fund_nav FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can view fund holdings" ON public.fund_holdings FOR SELECT TO authenticated USING (true);

-- Allow public read for funds (optional, depending on requirements, usually restricted to auth users but for demo maybe public)
-- CREATE POLICY "Public can view funds" ON public.funds FOR SELECT TO anon USING (true);

-- Trigger to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, name)
  VALUES (new.id, new.email, split_part(new.email, '@', 1));
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Grant permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
