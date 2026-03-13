-- Update funds table with new columns
ALTER TABLE public.funds 
ADD COLUMN market VARCHAR(20) CHECK (market IN ('A_SHARE', 'HK_SHARE', 'US_SHARE')),
ADD COLUMN sub_type VARCHAR(50), -- e.g., 'STOCK', 'BOND', 'MIX', 'QDII'
ADD COLUMN last_nav_update TIMESTAMP WITH TIME ZONE;

-- Create trading_calendar table
CREATE TABLE public.trading_calendar (
    date DATE PRIMARY KEY,
    market VARCHAR(20) NOT NULL,
    is_trading_day BOOLEAN DEFAULT true,
    description VARCHAR(100)
);

-- Create fund_nav_history table (Explicitly requested, though fund_nav is similar)
-- We will use this for the "independent script daily update" requirement
CREATE TABLE public.fund_nav_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fund_code VARCHAR(10) REFERENCES public.funds(code) ON DELETE CASCADE,
    nav DECIMAL(10,4) NOT NULL,
    accumulated_nav DECIMAL(10,4), -- 累计净值
    change_rate DECIMAL(10,4),
    nav_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(fund_code, nav_date)
);

-- Enable RLS for new tables
ALTER TABLE public.trading_calendar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fund_nav_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Authenticated users can view trading calendar" ON public.trading_calendar FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can view fund nav history" ON public.fund_nav_history FOR SELECT TO authenticated USING (true);

-- Create a secure function to add fund and holding
-- This function runs with SECURITY DEFINER to bypass RLS on funds table
CREATE OR REPLACE FUNCTION public.add_fund_holding(
    p_fund_code VARCHAR,
    p_shares DECIMAL,
    p_cost_price DECIMAL,
    p_fund_name VARCHAR DEFAULT NULL -- Optional, used if fund needs creation
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_fund_exists BOOLEAN;
    v_holding_id UUID;
BEGIN
    -- Get current user ID
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Check if fund exists
    SELECT EXISTS(SELECT 1 FROM public.funds WHERE code = p_fund_code) INTO v_fund_exists;

    -- If fund does not exist, insert it (Mocking metadata for now)
    IF NOT v_fund_exists THEN
        INSERT INTO public.funds (
            code, 
            name, 
            fund_type, 
            management_company,
            market,
            sub_type,
            created_at,
            updated_at
        ) VALUES (
            p_fund_code,
            COALESCE(p_fund_name, 'Unknown Fund ' || p_fund_code),
            'Hybrid', -- Default type
            'Unknown Company',
            'A_SHARE', -- Default market
            'MIX',
            NOW(),
            NOW()
        );
    END IF;

    -- Insert holding
    INSERT INTO public.holdings (
        user_id,
        fund_code,
        shares,
        cost_price
    ) VALUES (
        v_user_id,
        p_fund_code,
        p_shares,
        p_cost_price
    )
    RETURNING id INTO v_holding_id;

    RETURN jsonb_build_object('success', true, 'holding_id', v_holding_id);
END;
$$;
