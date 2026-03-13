
-- Consolidated Migration: Crawler Architecture & Portfolio Calculation V2
-- Replaces:
--   - 20240105000000_fix_crawler_schema.sql
--   - 20240105000000_link_catalog_history.sql
--   - 20240105000001_add_history_constraint.sql
--   - 20240105000001_portfolio_calc_rpc.sql

-- 1. Enhance fund_catalog to support latest NAV snapshot
-- This avoids joining heavy history tables for simple display
ALTER TABLE public.fund_catalog 
ADD COLUMN IF NOT EXISTS latest_nav DECIMAL(10,4),
ADD COLUMN IF NOT EXISTS latest_nav_date DATE,
ADD COLUMN IF NOT EXISTS daily_growth DECIMAL(10,4);

-- 2. Optimize Indexes for Crawler
-- Index on updated_at helps the crawler find stale funds
CREATE INDEX IF NOT EXISTS idx_fund_catalog_updated_at ON public.fund_catalog(updated_at);

-- 3. Fix fund_nav_history Constraints
-- Ensure uniqueness to prevent duplicate NAV entries for the same day
ALTER TABLE public.fund_nav_history
DROP CONSTRAINT IF EXISTS fund_nav_history_fund_code_nav_date_key;

ALTER TABLE public.fund_nav_history
ADD CONSTRAINT fund_nav_history_fund_code_nav_date_key UNIQUE (fund_code, nav_date);

-- 4. Fix Foreign Key Relationship
-- Point fund_nav_history to fund_catalog (the master list) instead of 'funds' (user subset)
-- We handle potential existing constraints safely
DO $$ 
BEGIN
    -- Drop old constraint pointing to 'funds' if it exists
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fund_nav_history_fund_code_fkey') THEN
        ALTER TABLE public.fund_nav_history DROP CONSTRAINT fund_nav_history_fund_code_fkey;
    END IF;

    -- Add new constraint pointing to 'fund_catalog'
    -- Note: This assumes all funds in history exist in catalog.
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fund_nav_history_fund_catalog_code_fkey') THEN
        ALTER TABLE public.fund_nav_history
        ADD CONSTRAINT fund_nav_history_fund_catalog_code_fkey
        FOREIGN KEY (fund_code)
        REFERENCES public.fund_catalog (code)
        ON DELETE CASCADE;
    END IF;
END $$;

-- 5. Create Portfolio Calculation RPC
-- Calculates real-time portfolio value using the latest NAV from catalog
CREATE OR REPLACE FUNCTION public.get_portfolio_with_latest_values(p_user_id UUID)
RETURNS TABLE (
    id UUID,
    fund_code VARCHAR,
    fund_name VARCHAR,
    shares DECIMAL,
    cost_price DECIMAL,
    current_nav DECIMAL,
    nav_date DATE,
    current_value DECIMAL,
    return_rate DECIMAL,
    daily_growth DECIMAL
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        h.id,
        h.fund_code,
        COALESCE(fc.name, f.name, '未知基金') as fund_name,
        h.shares,
        h.cost_price,
        COALESCE(fc.latest_nav, f.nav) as current_nav,
        COALESCE(fc.latest_nav_date, f.nav_date) as nav_date,
        -- Calculate Market Value: Shares * Latest NAV
        (h.shares * COALESCE(fc.latest_nav, f.nav, 0)) as current_value,
        -- Calculate Return Rate: (Current NAV - Cost Price) / Cost Price
        CASE 
            WHEN h.cost_price > 0 THEN ((COALESCE(fc.latest_nav, f.nav, 0) - h.cost_price) / h.cost_price)
            ELSE 0
        END as return_rate,
        fc.daily_growth
    FROM holdings h
    LEFT JOIN fund_catalog fc ON h.fund_code = fc.code
    LEFT JOIN funds f ON h.fund_code = f.code
    WHERE h.user_id = p_user_id;
END;
$$;
