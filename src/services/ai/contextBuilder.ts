import { FundTagger } from './fundTagger';

export class ContextBuilder {
    static buildUserProfileContext(userProfile: any): string {
        // ... (Keep existing implementation)
        if (!userProfile) return "User Risk Profile: Default (Balanced)";

        // Map 1-5 to descriptive text
        const levels = ['Very Low', 'Low', 'Medium', 'High', 'Very High'];
        const getLevel = (val: number) => levels[(val || 3) - 1];
        
        const excluded = userProfile.excluded_factors || [];
        const isExcluded = (key: string) => excluded.includes(key);
        
        const factorLine = (key: string, label: string) => {
            if (isExcluded(key)) return `- ${label}: EXCLUDED (User chose to ignore this factor)`;
            return `- ${label}: ${getLevel(userProfile[key])}`;
        };

        return `
User Risk Profile & Preferences:
- Risk Tolerance Level: ${userProfile.risk_tolerance || 'Balanced'}
- Focus: ${userProfile.focus_major_risks_only ? 'Major Risks Only (Filter Noise)' : 'Comprehensive (All Details)'}

Factor Importance (1-5 Scale):
${factorLine('volatility_weight', 'Volatility Sensitivity')}
${factorLine('drawdown_weight', 'Max Drawdown Sensitivity')}
${factorLine('sharpe_weight', 'Sharpe Ratio Priority')}
${factorLine('calmar_ratio', 'Calmar Ratio Priority')}
${factorLine('industry_concentration', 'Industry Concentration Concern')}
${factorLine('single_holding_concentration', 'Single Holding Concentration Concern')}
${factorLine('short_term_volatility', 'Short-term Volatility Tolerance')}
${factorLine('long_term_stability', 'Long-term Stability Priority')}
${factorLine('overseas_sensitivity', 'Overseas Asset Sensitivity')}

INSTRUCTION TO AGENT:
Adjust your analysis based on the user's specific sensitivities.
If a factor is marked as EXCLUDED, you MUST NOT use it as a basis for negative criticism or risk warnings.
For example, if 'Overseas Asset Sensitivity' is High, scrutinize QDII funds heavily.
If 'Short-term Volatility Tolerance' is EXCLUDED, do NOT warn about short-term fluctuations.
`;
    }

    static async buildHoldingsContext(holdings: any[], userTier: string = 'free', masterAgent?: any): Promise<string> {
        // ... (Keep new implementation from previous step)
        if (!holdings || holdings.length === 0) return "Holdings: None";

        // 1. Tagging & Enrichment
        const enrichedHoldings = await Promise.all(holdings.map(async (h) => {
            // Pass masterAgent to enable potential search capabilities for unknown funds
            const tags = await FundTagger.autoTagFund(h.fund_code, h.funds?.name || h.fund_name || 'Unknown Fund', masterAgent);
            return { ...h, tags };
        }));

        // 2. Core vs Satellite Split 
        // Logic: 
        // - Filter out 'Pure Bond' (pure debt) from CORE candidates to focus on risky assets.
        // - Sort by current value desc.
        // - Select top 80% value OR at least top 5 funds.
        // - Max limit: 8 for free, 20 for premium/premium_ii.

        // Sort by current value desc
        enrichedHoldings.sort((a, b) => (b.current_value || 0) - (a.current_value || 0));
        
        const totalValue = enrichedHoldings.reduce((sum, h) => sum + (h.current_value || 0), 0);
        let accumulatedValue = 0;
        const coreHoldings: any[] = [];
        const satelliteHoldings: any[] = [];

        // Determine max core size based on tier
        const maxCoreSize = (userTier === 'premium' || userTier === 'premium_ii') ? 20 : 8;

        for (const h of enrichedHoldings) {
            const isPureBond = h.tags?.asset_class?.includes('债券') && h.tags?.sub_type === '纯债';
            
            // Criteria to be a CORE holding:
            // 1. Must NOT be a pure bond fund (unless user holds ONLY bonds, but here we prioritize risky assets)
            // 2. We haven't reached max core size yet
            // 3. We haven't reached 80% value coverage OR we haven't reached minimum 5 funds
            
            const isCoreCandidate = !isPureBond;
            const belowMaxLimit = coreHoldings.length < maxCoreSize;
            const belowValueThreshold = (accumulatedValue / totalValue < 0.8) || (coreHoldings.length < 5);

            if (isCoreCandidate && belowMaxLimit && belowValueThreshold) {
                coreHoldings.push(h);
                accumulatedValue += (h.current_value || 0);
            } else {
                satelliteHoldings.push(h);
            }
        }

        // 3. Aggregate Satellite
        // Group satellites by Asset Class & Theme
        const satelliteGroups: Record<string, any> = {};
        satelliteHoldings.forEach(h => {
            const key = `${h.tags.asset_class} - ${h.tags.themes[0] || 'Other'}`;
            if (!satelliteGroups[key]) {
                satelliteGroups[key] = {
                    group_name: key,
                    total_value: 0,
                    fund_count: 0,
                    funds: []
                };
            }
            satelliteGroups[key].total_value += (h.current_value || 0);
            satelliteGroups[key].fund_count += 1;
            satelliteGroups[key].funds.push(h.funds?.name || h.fund_name);
        });

        // 4. Construct Context String
        return `
Current Portfolio Analysis Structure:

[CORE HOLDINGS] (Focus your deep analysis here - Top 80% Value):
${JSON.stringify(coreHoldings.map(h => ({
    code: h.fund_code,
    name: h.funds?.name || h.fund_name,
    value: h.current_value,
    tags: h.tags
})), null, 2)}

[SATELLITE AGGREGATES] (Analyze these as broad exposure groups - Remaining 20%):
${JSON.stringify(Object.values(satelliteGroups), null, 2)}
        `;
    }
}
