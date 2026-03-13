-- Add subscription_tier column to users table
ALTER TABLE public.users 
ADD COLUMN subscription_tier VARCHAR(20) DEFAULT 'free' CHECK (subscription_tier IN ('free', 'premium_i', 'premium_ii')),
ADD COLUMN report_time TIME DEFAULT '14:45' CHECK (report_time >= '14:25' AND report_time <= '14:45');

-- Create subscriptions table
CREATE TABLE public.subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    tier VARCHAR(20) NOT NULL CHECK (tier IN ('free', 'premium_i', 'premium_ii')),
    status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'canceled', 'expired', 'past_due')),
    current_period_start TIMESTAMP WITH TIME ZONE,
    current_period_end TIMESTAMP WITH TIME ZONE,
    payment_method VARCHAR(50),
    external_subscription_id VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS for subscriptions
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

-- Subscriptions RLS policies
CREATE POLICY "Users can view own subscriptions" ON public.subscriptions FOR SELECT USING (auth.uid() = user_id);

-- Create payment_webhooks table for audit logs
CREATE TABLE public.payment_webhooks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider VARCHAR(50) NOT NULL,
    payload JSONB NOT NULL,
    processed BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create data_sources table for compliant data fetching configuration
CREATE TABLE public.data_sources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('fund_nav', 'news', 'sentiment', 'other')),
    api_endpoint VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    config JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS for data_sources (Read-only for authenticated users)
ALTER TABLE public.data_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view data sources" ON public.data_sources FOR SELECT TO authenticated USING (true);

-- Insert default compliant data sources
INSERT INTO public.data_sources (name, type, api_endpoint, config) VALUES
('Official Fund Disclosure', 'fund_nav', 'https://api.example.com/funds', '{"priority": 1}'),
('Sina Finance News', 'news', 'https://api.sina.com.cn/news', '{"priority": 1}'),
('East Money News', 'news', 'https://api.eastmoney.com/news', '{"priority": 2}');
