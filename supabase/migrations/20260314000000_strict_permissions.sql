
-- 1. Revoke all permissions from 'anon' role (Public/Not Logged In)
-- Ensure anonymous users cannot access anything by default
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
-- Grant minimal usage on schema to allow connection, but no table access
GRANT USAGE ON SCHEMA public TO anon;

-- 2. Create helper function to check if user is admin
-- SECURITY DEFINER is crucial here: it allows the function to bypass RLS on the 'users' table
-- to check the role, even if the user technically can't query the whole users table.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Policy Cleanup & Admin Override
-- We will iterate through tables to ensure:
-- a) Users have their scoped access
-- b) Admins have full access
-- c) Anon has NO access (handled by REVOKE above and ensuring no policies grant to 'anon' or 'public')

-- ========================================================
-- TABLE: users
-- ========================================================
-- Allow users to view/edit their own profile
DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;

CREATE POLICY "Users can view own profile" ON public.users FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE TO authenticated USING (auth.uid() = id);

-- Allow Admins full access to users table
CREATE POLICY "Admins can do everything on users" ON public.users FOR ALL TO authenticated
USING (is_admin()) WITH CHECK (is_admin());

-- ========================================================
-- TABLE: holdings
-- ========================================================
-- Ensure users can CRUD their own holdings
-- (Existing policies might be there, we recreate to be sure/clean)
DROP POLICY IF EXISTS "Users can view own holdings" ON public.holdings;
DROP POLICY IF EXISTS "Users can insert own holdings" ON public.holdings;
DROP POLICY IF EXISTS "Users can update own holdings" ON public.holdings;
DROP POLICY IF EXISTS "Users can delete own holdings" ON public.holdings;

CREATE POLICY "Users can view own holdings" ON public.holdings FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own holdings" ON public.holdings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own holdings" ON public.holdings FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own holdings" ON public.holdings FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Admin Override
CREATE POLICY "Admins can do everything on holdings" ON public.holdings FOR ALL TO authenticated
USING (is_admin()) WITH CHECK (is_admin());

-- ========================================================
-- TABLE: risk_reports (The "Create Risk Text" requirement)
-- ========================================================
DROP POLICY IF EXISTS "Users can view own risk reports" ON public.risk_reports;
DROP POLICY IF EXISTS "Users can insert own risk reports" ON public.risk_reports;
DROP POLICY IF EXISTS "Users can update own risk reports" ON public.risk_reports;

CREATE POLICY "Users can view own risk reports" ON public.risk_reports FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own risk reports" ON public.risk_reports FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own risk reports" ON public.risk_reports FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Admin Override
CREATE POLICY "Admins can do everything on risk_reports" ON public.risk_reports FOR ALL TO authenticated
USING (is_admin()) WITH CHECK (is_admin());

-- ========================================================
-- TABLE: funds, fund_nav, fund_tags (Shared Public Data)
-- ========================================================
-- Authenticated Users: Read Only
-- Admins: Full Control

-- Funds
DROP POLICY IF EXISTS "Authenticated users can view funds" ON public.funds;
CREATE POLICY "Authenticated users can view funds" ON public.funds FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can do everything on funds" ON public.funds FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Fund Nav
DROP POLICY IF EXISTS "Authenticated users can view fund nav" ON public.fund_nav;
CREATE POLICY "Authenticated users can view fund nav" ON public.fund_nav FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can do everything on fund_nav" ON public.fund_nav FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Fund Tags (Assuming table exists from previous migrations)
DROP POLICY IF EXISTS "Authenticated users can view fund tags" ON public.fund_tags;
-- Check if table exists to avoid error, but in migration file we assume schema state. 
-- We'll just create it if it exists, wrapping in DO block is safer but plain SQL is standard for migrations if we know order.
-- Assuming table exists.
CREATE POLICY "Authenticated users can view fund tags" ON public.fund_tags FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can do everything on fund tags" ON public.fund_tags FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- ========================================================
-- OTHER TABLES (Apply Generic Admin Pattern)
-- ========================================================

-- Portfolios
DROP POLICY IF EXISTS "Admins can do everything on portfolios" ON public.portfolios;
CREATE POLICY "Admins can do everything on portfolios" ON public.portfolios FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Reports (Old table)
DROP POLICY IF EXISTS "Admins can do everything on reports" ON public.reports;
CREATE POLICY "Admins can do everything on reports" ON public.reports FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Risk Analysis
DROP POLICY IF EXISTS "Admins can do everything on risk_analysis" ON public.risk_analysis;
CREATE POLICY "Admins can do everything on risk_analysis" ON public.risk_analysis FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- User Configs
DROP POLICY IF EXISTS "Admins can do everything on user_model_configs" ON public.user_model_configs;
CREATE POLICY "Admins can do everything on user_model_configs" ON public.user_model_configs FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS "Admins can do everything on user_agent_configs" ON public.user_agent_configs;
CREATE POLICY "Admins can do everything on user_agent_configs" ON public.user_agent_configs FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Subscriptions
DROP POLICY IF EXISTS "Admins can do everything on subscriptions" ON public.subscriptions;
CREATE POLICY "Admins can do everything on subscriptions" ON public.subscriptions FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- AI Analysis Logs
DROP POLICY IF EXISTS "Admins can do everything on ai_analysis_logs" ON public.ai_analysis_logs;
CREATE POLICY "Admins can do everything on ai_analysis_logs" ON public.ai_analysis_logs FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Report Generation Jobs & Webhooks (Admin/System Only)
-- Ensure users cannot access these, only admins
DROP POLICY IF EXISTS "Admins can do everything on report_generation_jobs" ON public.report_generation_jobs;
CREATE POLICY "Admins can do everything on report_generation_jobs" ON public.report_generation_jobs FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS "Admins can do everything on payment_webhooks" ON public.payment_webhooks;
CREATE POLICY "Admins can do everything on payment_webhooks" ON public.payment_webhooks FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- ========================================================
-- Final Cleanup of 'anon' Policies
-- ========================================================
-- Just to be absolutely safe, drop any potential policy that grants access to 'public' or 'anon'
-- Note: 'DROP POLICY IF EXISTS' requires knowing the policy name. 
-- Since we revoked privileges, policies won't grant access anyway, but good to be clean.
-- We can't iterate easily in SQL script without dynamic SQL.
-- The REVOKE statements at the top are the primary defense.
