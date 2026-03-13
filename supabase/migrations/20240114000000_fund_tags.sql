-- 1. Create a `fund_tags` table to store structured tags for funds
-- Note: A fund can have multiple tags, categorized by 'type'
-- Categories: 'AssetClass' (Equity/Bond/QDII), 'Strategy' (Active/Passive/Index), 'Theme' (AI/Medical/Gold), 'Style' (Value/Growth)

CREATE TABLE public.fund_tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fund_code VARCHAR(20) NOT NULL,
    tag_category VARCHAR(50) NOT NULL, -- e.g., 'AssetClass', 'Strategy', 'Theme'
    tag_value VARCHAR(100) NOT NULL,   -- e.g., 'Bond', 'Pure Bond', 'AI Application'
    confidence_score NUMERIC DEFAULT 1.0, -- If auto-tagged by AI/Rule, score < 1.0
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(fund_code, tag_category, tag_value)
);

-- Index for fast lookup
CREATE INDEX idx_fund_tags_code ON public.fund_tags(fund_code);

-- 2. Add `tags` JSONB column to `fund_catalog` for easier querying/caching
ALTER TABLE public.fund_catalog 
ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '{}'::jsonb;
-- Example structure: { "asset_class": "Bond", "strategy": "Pure Bond", "theme": ["Government Bond"] }

-- 3. RLS
ALTER TABLE public.fund_tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to fund tags"
    ON public.fund_tags FOR SELECT
    USING (true);

-- Allow service role or admin to insert/update (for now, authenticated users can also help tag if community-driven)
CREATE POLICY "Allow authenticated users to suggest tags"
    ON public.fund_tags FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');
