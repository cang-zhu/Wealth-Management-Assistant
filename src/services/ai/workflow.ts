import { MacroAgent, IndustryAgent, ManagerAgent, SentimentAgent, CriticAgent, MasterAgent } from './agents';
import { supabase } from '../../supabase/client'; // Adjust path as needed
import { ContextBuilder } from './contextBuilder';
import { MarketDataFetcher } from './marketDataFetcher';
import { AILogger } from './aiLogger';
import { getLLM } from './llmProvider';

export class RiskAnalysisWorkflow {
    // Agents instantiated without logger initially
    private macroAgent = new MacroAgent();
    private industryAgent = new IndustryAgent();
    private managerAgent = new ManagerAgent();
    private sentimentAgent = new SentimentAgent();
    private criticAgent = new CriticAgent();
    private masterAgent = new MasterAgent();

    // Main entry point
    async runWorkflow(userId: string, userTier: string = 'free') {
        console.log(`Starting Risk Workflow for User: ${userId} (Tier: ${userTier})`);

        // --- NEW: Fetch Per-Agent Custom Configurations ---
        if (userTier === 'premium_ii' || userTier === 'admin') {
            try {
                const { data: agentConfigs } = await supabase
                    .from('user_agent_configs')
                    .select('*')
                    .eq('user_id', userId);
                
                if (agentConfigs && agentConfigs.length > 0) {
                    console.log(`Found ${agentConfigs.length} custom agent configurations.`);
                    agentConfigs.forEach(config => {
                        const workflowConfig = config.workflow_config;
                        if (!workflowConfig) return;

                        switch (config.agent_type) {
                            case 'macro':
                                this.macroAgent.setLLM(getLLM('Macro Economist', workflowConfig));
                                break;
                            case 'industry':
                                this.industryAgent.setLLM(getLLM('Industry Analyst', workflowConfig));
                                break;
                            case 'manager':
                                this.managerAgent.setLLM(getLLM('Manager Profiler', workflowConfig));
                                break;
                            case 'sentiment':
                                this.sentimentAgent.setLLM(getLLM('Sentiment Analyst', workflowConfig));
                                break;
                            case 'critic':
                                this.criticAgent.setLLM(getLLM('Critic', workflowConfig));
                                break;
                            case 'master':
                                this.masterAgent.setLLM(getLLM('Chief Risk Officer', workflowConfig));
                                break;
                        }
                    });
                }
            } catch (err) {
                console.error("Failed to load custom agent configs, falling back to defaults", err);
            }
        }
        // ---------------------------------------------------

        // Initialize Logger for this run
        const reportDate = new Date().toISOString().split('T')[0];
        
        // Initialize report record (create new one every time)
        const { data: reportData, error: initError } = await supabase
            .from('risk_reports')
            .insert({
                user_id: userId,
                report_date: reportDate,
                status: 'processing'
            })
            .select()
            .single();
            
        if (initError || !reportData) {
            console.error("Failed to initialize report record:", initError);
            throw new Error("无法初始化报告记录");
        }
        
        const reportId = reportData.id;
        const logger = new AILogger(reportId);
        
        // Inject logger into all agents
        this.macroAgent.setLogger(logger);
        this.industryAgent.setLogger(logger);
        this.managerAgent.setLogger(logger);
        this.sentimentAgent.setLogger(logger);
        this.criticAgent.setLogger(logger);
        this.masterAgent.setLogger(logger);

        // 1. Fetch User Holdings & Profile
        const [holdingsRes, userRes] = await Promise.all([
            supabase.from('holdings').select('*, funds(name, code, fund_type, nav_date)').eq('user_id', userId),
            supabase.from('users').select('risk_profile_config').eq('id', userId).single()
        ]);
        
        const holdings = holdingsRes.data;
        const userProfile = userRes.data?.risk_profile_config || {};
        
        if (holdingsRes.error || !holdings || holdings.length === 0) {
            // Check if user exists but has no holdings
            if (!holdings || holdings.length === 0) {
                console.warn("No holdings found for user, but proceeding with empty context for report generation.");
                // We can't really analyze risk without holdings, but let's allow partial report or handle gracefully.
                // Or throw specific error that UI can catch and show "Please add holdings first"
                throw new Error("请先添加持仓数据，再生成风险报告。");
            }
            throw new Error("No holdings found or error fetching data.");
        }

        // 1.5 Fetch Real-time Market Context
        const marketStatus = await MarketDataFetcher.prepareMarketContext(holdings);
        
        // Build Context
        const userContext = ContextBuilder.buildUserProfileContext(userProfile);
        // Pass masterAgent to enable AI-assisted tagging/search for unknown funds
        const holdingsContext = await ContextBuilder.buildHoldingsContext(holdings, userTier, this.masterAgent);
        
        const analysisContext = {
            userContext,
            userProfile,
            marketStatus, // Contains isTrading flag and freshness summary
            holdingsContext
        };

        // 2. Parallel Initial Analysis (All Tiers)
        // Inject rich context into each agent
        const [macro, industry, manager, sentiment] = await Promise.all([
            this.macroAgent.analyze(holdings, analysisContext),
            this.industryAgent.analyze(holdings, analysisContext),
            this.managerAgent.analyze(holdings, analysisContext),
            this.sentimentAgent.analyze(holdings, analysisContext)
        ]);

        const initialDrafts = { macro, industry, manager, sentiment };
        let finalContext: any = { ...initialDrafts };

        // 3. Workflow Branching based on Tier
        if (userTier === 'premium_ii' || userTier === 'premium') {
            console.log("Running Premium Workflow: Enabling Critic Agent...");
            
            // Step 3a: Reverse Review
            // Critic also needs to know user profile to judge if the analysis fits the user
            const critique = await this.criticAgent.analyze(initialDrafts, analysisContext);
            
            // Step 3b: Conditional Verification (Mock logic)
            if (critique.contradictions && critique.contradictions.length > 0) {
                const verification = await this.criticAgent.verifyContradictions(critique.search_queries || []);
                finalContext = { ...finalContext, critique, verification };
            } else {
                finalContext = { ...finalContext, critique };
            }
        } else {
            console.log("Running Standard Workflow: Skipping Critic Agent.");
        }

        // 4. Synthesis (Master Agent)
        // Master agent definitely needs the profile to weight the final score
        // Also needs marketStatus to know if it should search for intraday NAV
        const finalOutput = await this.masterAgent.analyze(finalContext, { ...analysisContext, userTier });

        // 5. Save Results
        // Upsert report to DB
        const { error: saveError } = await supabase
            .from('risk_reports')
            .update({
                total_risk_score: finalOutput.risk_score || 50, // Default if parsing fails
                risk_level: this.mapScoreToLevel(finalOutput.risk_score),
                content: finalOutput, // Stores the full structured JSON
                is_premium_report: userTier === 'premium_ii',
                status: 'completed'
            })
            .eq('id', reportId);

        if (saveError) {
            console.error("Failed to save report:", saveError);
            throw new Error(`保存报告失败: ${saveError.message}`);
        }

        return finalOutput;
    }

    private mapScoreToLevel(score: number): string {
        if (score >= 80) return 'High';
        if (score >= 40) return 'Medium';
        return 'Low';
    }
}
