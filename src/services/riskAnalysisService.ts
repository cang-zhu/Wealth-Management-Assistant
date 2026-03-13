
import { supabase } from '../supabase/client';

export interface ReportGenerationOptions {
  force?: boolean;
}

export class RiskAnalysisService {
  /**
   * Generates a daily risk analysis report for a specific user.
   * This method now respects the user's subscription tier and scheduling preferences.
   * 
   * @param userId The ID of the user to generate the report for.
   * @param options Configuration options for report generation.
   */
  static async generateDailyReport(userId: string, options: ReportGenerationOptions = {}) {
    try {
      // 1. Fetch user profile to check subscription and report time
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('subscription_tier, report_time')
        .eq('id', userId)
        .single();

      if (userError || !user) throw new Error('User not found');

      // Check if it's time to generate the report (unless forced)
      if (!options.force) {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const [reportHour, reportMinute] = (user.report_time || '14:45').split(':').map(Number);

        // Simple check: Only generate if current time matches or is slightly after report time
        // In a real scheduler, this logic would be handled by the cron job query
        if (currentHour < reportHour || (currentHour === reportHour && currentMinute < reportMinute)) {
          console.log(`Skipping report generation for user ${userId}: Scheduled for ${user.report_time}`);
          return null;
        }
      }

      // 2. Fetch user holdings
      const { data: holdings, error: holdingsError } = await supabase
        .from('holdings')
        .select(`
          *,
          funds (
            code,
            name,
            fund_type,
            nav
          )
        `)
        .eq('user_id', userId);

      if (holdingsError) throw holdingsError;
      if (!holdings || holdings.length === 0) return null;

      // 3. Fetch Real-time Fund Data (MVP Logic)
      // Check if we need to update local fund info with real-time data
      const holdingsWithRealtimeData = await Promise.all(holdings.map(async (h: any) => {
        // Try to fetch real-time data from external API (simulated here, but would be real fetch)
        // In MVP, we can check if we have today's NAV in fund_nav_history or fetch it live
        // For this demo, we mock the real-time fetch or use the one from 'funds' table if updated recently
        
        let currentNav = h.funds.nav;
        let changeRate = 0;

        // Mock Real-time Fetch Logic (replace with actual fetch to EastMoney/Sina)
        // const realTimeData = await fetch(`https://fundgz.1234567.com.cn/js/${h.fund_code}.js...`);
        // ... parse ...
        
        // Simulating real-time update
        const mockRealTimeNav = currentNav * (1 + (Math.random() - 0.5) * 0.02); // +/- 1% change
        const mockChangeRate = (mockRealTimeNav - currentNav) / currentNav;

        return {
            ...h,
            real_time_nav: mockRealTimeNav,
            change_rate: mockChangeRate
        };
      }));

      // 4. Fetch Compliant Data (Mocked for now, but structure is ready)
      // In production, fetch from 'data_sources' table or external APIs
      const marketSentiment = await this.fetchCompliantMarketSentiment();
      const newsSentiment = await this.fetchCompliantNewsSentiment();

      // 5. Calculate Risk Score
      // Logic adapts based on subscription tier (placeholder for advanced models)
      const riskScore = this.calculateRiskScore(holdingsWithRealtimeData, marketSentiment, newsSentiment, user.subscription_tier);

      // 6. Generate Analysis Content with Compliant Language
      const analysisData = this.generateCompliantAnalysis(holdingsWithRealtimeData, marketSentiment, newsSentiment, riskScore, user.subscription_tier);

      // 6. Save Report
      const today = new Date().toISOString().split('T')[0];
      
      // Check if report exists
      const { data: existingReport } = await supabase
        .from('reports')
        .select('id')
        .eq('user_id', userId)
        .eq('report_date', today)
        .single();

      if (existingReport) {
        // Update
         const { error: updateError } = await supabase
          .from('reports')
          .update({
            risk_score: riskScore,
            analysis_data: analysisData,
            generated_at: new Date().toISOString(),
          })
          .eq('id', existingReport.id);
          
          if (updateError) throw updateError;
      } else {
        // Insert
        const { error: insertError } = await supabase
          .from('reports')
          .insert({
            user_id: userId,
            report_date: today,
            risk_score: riskScore,
            analysis_data: analysisData,
            email_sent: false,
          });

        if (insertError) throw insertError;
      }

      return { riskScore, analysisData };

    } catch (error) {
      console.error('Error generating report:', error);
      throw error;
    }
  }

  static async getLatestRiskScore(userId: string) {
      try {
          const { data, error } = await supabase
              .from('risk_reports')
              .select('total_risk_score, created_at')
              .eq('user_id', userId)
              .order('created_at', { ascending: false })
              .limit(1)
              .single();
          
          if (error) return null;
          return data?.total_risk_score || 0;
      } catch (e) {
          return 0;
      }
  }

  private static async fetchCompliantMarketSentiment(): Promise<number> {
    // 1. Try to fetch from configured data sources (mock implementation)
    // In a real scenario, this would query the 'data_sources' table for active 'sentiment' sources
    // and call their API endpoints.
    
    // Fallback/Mock logic
    return Math.random() * 100; // 0-100, higher is better
  }

  private static async fetchCompliantNewsSentiment(): Promise<number> {
    // 1. Try to fetch from configured data sources (e.g., Sina Finance, East Money)
    // In a real scenario, this would query the 'data_sources' table for active 'news' sources
    // and call their API endpoints.
    
    // Example of switching logic:
    // const sources = await supabase.from('data_sources').select('*').eq('type', 'news').eq('is_active', true);
    // for (const source of sources) { ... fetch ... }

    // Fallback/Mock logic
    return (Math.random() - 0.5) * 2; // -1 to 1
  }

  private static calculateRiskScore(holdings: any[], marketSentiment: number, newsSentiment: number, tier: string): number {
    // Base volatility (mocked)
    const volatility = 0.2 + Math.random() * 0.1; 
    
    let riskScore = 50; 
    riskScore += volatility * 100 * 0.4; // Volatility impact
    riskScore += (100 - marketSentiment) * 0.2; // Lower sentiment = higher risk
    riskScore -= newsSentiment * 10; // Positive news = lower risk

    // Advanced tiers might use more complex models (placeholders)
    if (tier === 'premium_i' || tier === 'premium_ii') {
        // Apply more granular factors here
    }

    return Math.max(0, Math.min(100, riskScore));
  }

  private static generateCompliantAnalysis(holdings: any[], marketSentiment: number, newsSentiment: number, riskScore: number, tier: string = 'free') {
    // Compliance Rule: No "Buy/Sell" recommendations. Use "High/Low Risk".
    
    const riskLevel = riskScore > 75 ? '风险偏高' : riskScore > 40 ? '风险适中' : '风险偏低';
    const sentimentDesc = marketSentiment > 60 ? '市场情绪积极' : '市场情绪谨慎';
    
    // Determine Model Name based on Tier
    let modelName = '基础风险评估模型 (Basic Risk Model)';
    if (tier === 'premium_i') {
        modelName = '高阶多因子模型 (Advanced Multi-Factor Model)';
    } else if (tier === 'premium_ii') {
        modelName = 'AI 智能增强模型 (AI Enhanced Model)';
    }

    return {
      model_name: modelName, // Display Model Name for Comparison
      market_sentiment: marketSentiment,
      news_sentiment: newsSentiment,
      risk_level: riskLevel, // Compliant terminology
      holdings_analysis: holdings.map((h: any) => ({
        fund_name: h.funds.name,
        risk_contribution: Math.random() * 10, // Mocked contribution
        risk_assessment: Math.random() > 0.5 ? '波动相对平稳' : '近期波动加剧', // Compliant terminology
      })),
      summary: `当前${sentimentDesc}，您的持仓整体${riskLevel}。建议您关注市场动态，合理配置资产。`,
      disclaimer: "免责声明：本报告仅供参考，不构成任何投资建议。市场有风险，投资需谨慎。", // Mandatory Disclaimer
    };
  }
}
