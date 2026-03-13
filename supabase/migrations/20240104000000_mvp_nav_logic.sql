-- Create a separate fund_catalog table for caching the full market list
-- This allows for lightweight lookups and daily diffs for new funds
CREATE TABLE public.fund_catalog (
    code VARCHAR(10) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    type VARCHAR(50), -- e.g., '股票型', '混合型'
    pinyin_abbr VARCHAR(50), -- e.g., 'ZOGYQYZ' for search optimization
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS for fund_catalog
ALTER TABLE public.fund_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view fund catalog" ON public.fund_catalog FOR SELECT TO authenticated USING (true);

-- Function to archive daily NAV and update current NAV
-- This is intended to be called by the daily batch job (e.g., via Supabase Edge Function or Cron)
CREATE OR REPLACE FUNCTION public.archive_daily_nav(
    p_fund_code VARCHAR,
    p_nav DECIMAL,
    p_nav_date DATE,
    p_accumulated_nav DECIMAL DEFAULT NULL,
    p_change_rate DECIMAL DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- 1. Archive current/previous NAV to history if it's different or new date
    -- Note: We use ON CONFLICT DO NOTHING to avoid duplicates if run multiple times for same day
    INSERT INTO public.fund_nav_history (
        fund_code, 
        nav, 
        accumulated_nav, 
        change_rate, 
        nav_date
    ) VALUES (
        p_fund_code,
        p_nav,
        p_accumulated_nav,
        p_change_rate,
        p_nav_date
    )
    ON CONFLICT (fund_code, nav_date) 
    DO UPDATE SET 
        nav = EXCLUDED.nav,
        accumulated_nav = EXCLUDED.accumulated_nav,
        change_rate = EXCLUDED.change_rate;

    -- 2. Update the main funds table with the latest NAV
    UPDATE public.funds
    SET 
        nav = p_nav,
        nav_date = p_nav_date,
        last_nav_update = NOW(),
        updated_at = NOW()
    WHERE code = p_fund_code;
END;
$$;
