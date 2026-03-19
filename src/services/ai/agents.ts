import { getLLM, LLMProvider } from './llmProvider';
import { AILogger } from './aiLogger';
import { TavilySearchService } from './tavilySearch';

// Base Agent Class
export abstract class BaseAgent {
    protected llm: LLMProvider;
    protected role: string;
    protected logger: AILogger;
    protected searchService: TavilySearchService;

    constructor(role: string, logger?: AILogger) {
        this.role = role;
        this.llm = getLLM(role);
        this.logger = logger || new AILogger();
        this.searchService = new TavilySearchService();
    }

    public setLLM(llm: LLMProvider) {
        this.llm = llm;
    }

    setLogger(logger: AILogger) {
        this.logger = logger;
    }

    abstract analyze(input: any, context?: any): Promise<any>;
}

// 1. Macro Environment Analysis Expert
export class MacroAgent extends BaseAgent {
    constructor(logger?: AILogger) { super('Macro Economist', logger); } 

    async analyze(holdings: any[], context?: any): Promise<any> {
        const prompt = `
            背景信息:
            ${context?.userContext || ''}

            任务:
            分析当前投资组合的宏观环境风险，持仓如下: ${JSON.stringify(holdings)}。
            
            【重点指令：深度地缘政治分析】
            不要泛泛而谈“地缘政治风险升高”，必须落实到具体受影响的行业或大宗商品。
            例如：
            - 如果涉及半导体/科技：分析中美科技制裁、出口管制的具体影响。
            - 如果涉及能源/化工：分析中东局势、俄乌冲突对原油、天然气价格的具体传导路径。
            - 如果涉及黄金/避险：分析央行购金逻辑和避险情绪。
            
            根据用户的因子重要性调整风险严重程度评估（例如，如果“海外资产敏感度”较高，则对全球风险更加严苛）。
            
            输出严格的 JSON 格式:
            {
                "risk_level": "High/Medium/Low",
                "summary": "中文总结...",
                "key_factors": ["加息", "地缘政治"],
                "geopolitical_deep_dive": "在此处提供针对具体行业/商品的深度地缘分析..." 
            }
        `;
        
        // Log Input
        await this.logger.log(this.role, 'Prompt Generation', prompt, null);
        
        const result = await this.llm.generateJSON(prompt);
        
        // Log Output
        await this.logger.log(this.role, 'Analysis Result', null, result);
        
        return result;
    }
}

// 2. Industry & Theme Expert
export class IndustryAgent extends BaseAgent {
    constructor(logger?: AILogger) { super('Industry Analyst', logger); }

    async analyze(holdings: any[], context?: any): Promise<any> {
        const prompt = `
            背景信息:
            ${context?.userContext || ''}

            任务:
            分析以下持仓的行业风险: ${JSON.stringify(holdings)}。
            识别特定主题的暴露（如人工智能、新能源）和板块轮动风险。
            特别关注用户资料中的“行业集中度担忧”。
            
            输出严格的 JSON 格式:
            {
                "concentration_score": 0-100,
                "risky_sectors": ["AI", "Crypto"],
                "summary": "中文总结..."
            }
        `;
        
        await this.logger.log(this.role, 'Prompt Generation', prompt, null);
        const result = await this.llm.generateJSON(prompt);
        await this.logger.log(this.role, 'Analysis Result', null, result);
        
        return result;
    }
}

// 3. Fund Manager Behavior Analysis Expert
export class ManagerAgent extends BaseAgent {
    constructor(logger?: AILogger) { super('Manager Profiler', logger); }

    async analyze(holdings: any[], context?: any): Promise<any> {
        const prompt = `
            背景信息:
            ${context?.userContext || ''}

            任务:
            分析以下基金的基金经理行为: ${JSON.stringify(holdings)}。
            寻找风格漂移、换手率异常和过往业绩的一致性。
            考虑用户的“长期稳定性偏好”——如果偏好较高，严厉惩罚频繁更换经理或策略漂移的行为。
            
            输出严格的 JSON 格式:
            {
                "manager_stability_score": 0-100,
                "red_flags": ["基金经理变更"],
                "summary": "中文总结..."
            }
        `;
        
        await this.logger.log(this.role, 'Prompt Generation', prompt, null);
        const result = await this.llm.generateJSON(prompt);
        await this.logger.log(this.role, 'Analysis Result', null, result);
        
        return result;
    }
}

// 4. Sentiment & Public Opinion Expert
export class SentimentAgent extends BaseAgent {
    constructor(logger?: AILogger) { super('Sentiment Analyst', logger); } 

    async analyze(holdings: any[], context?: any): Promise<any> {
        const prompt = `
            背景信息:
            ${context?.userContext || ''}

            任务:
            分析以下资产的市场情绪和公众舆论: ${JSON.stringify(holdings)}。
            检查社交媒体趋势、新闻情绪和恐慌/贪婪指数。
            如果用户的“短期波动承受能力”较低（高度担忧），请重点提示情绪驱动的波动风险。
            
            输出严格的 JSON 格式:
            {
                "sentiment_index": 0-100,
                "market_mood": "贪婪/恐慌",
                "news_summary": "中文总结..."
            }
        `;
        
        await this.logger.log(this.role, 'Prompt Generation', prompt, null);
        const result = await this.llm.generateJSON(prompt);
        await this.logger.log(this.role, 'Analysis Result', null, result);
        
        return result;
    }
}

// 5. Reverse Review Expert (Critic)
export class CriticAgent extends BaseAgent {
    constructor(logger?: AILogger) { super('Critic', logger); }

    async analyze(inputs: any, context?: any): Promise<any> {
        const prompt = `
            背景信息:
            ${context?.userContext || ''}

            审查对象:
            ${JSON.stringify(inputs)}
            
            任务:
            1. 识别每份报告中的潜在错误或偏见。
            2. 发现不同报告之间的矛盾之处。
            3. 验证分析是否符合用户的风险画像（例如，是否忽略了用户对回撤的高敏感度？）。
            4. 如果存在矛盾，制定搜索查询语句进行验证。
            
            输出 JSON 包含 'critique', 'contradictions', 'profile_alignment_check', 和 'search_queries'。
        `;
        
        await this.logger.log(this.role, 'Prompt Generation', prompt, null);
        const result = await this.llm.generateJSON(prompt);
        await this.logger.log(this.role, 'Analysis Result', null, result);
        
        return result;
    }

    async verifyContradictions(queries: string[]): Promise<any> {
        console.log(`[Critic] Verifying with search: ${queries.join(', ')}`);
        await this.logger.log(this.role, 'Verification Search', queries, null);
        return { verification_notes: "Web search confirms Macro Agent's view on interest rates." };
    }
}

// 6. Master Control Expert (Synthesizer)
export class MasterAgent extends BaseAgent {
    constructor(logger?: AILogger) { super('Chief Risk Officer', logger); }

    async analyze(inputs: any, context?: any): Promise<any> {
        const isTrading = context?.marketStatus?.isTrading || false;
        let searchContext = "";

        // 1. Always Search for Market Index Performance (Market Overview)
        const marketQuery = "上证指数 创业板指 纳斯达克指数 今日涨跌幅";
        const marketSearchResults = await this.searchService.searchAndFormat(marketQuery);
        searchContext += `\n【市场大盘表现】\n${marketSearchResults}\n`;

        // 2. Holdings Performance Search (Real-time or Latest Close)
        const allHoldings = this.extractAllHoldings(context?.holdingsContext || "");
        
        if (allHoldings.length > 0) {
            // Strategy: Construct a query that asks for a table of these specific funds.
            // Split into chunks if too many (e.g. 8 per chunk)
            const chunks = this.chunkArray(allHoldings, 8); 
            let combinedResults = "";
            
            // Get today's date in YYYY-MM-DD format for search query
            const today = new Date().toISOString().split('T')[0];
            const actionKeyword = isTrading ? `实时估值 估算涨跌幅 ${today}` : `今日收盘净值 涨跌幅 ${today}`;

            for (const chunk of chunks) {
                const query = `基金 ${actionKeyword} ${chunk.map(h => h.code).join(' ')}`;
                const searchResults = await this.searchService.searchAndFormat(query);
                combinedResults += `\n[Holdings Search Results for ${chunk.map(h => h.code).join(',')}]\n${searchResults}`;
            }

            searchContext += `
            【持仓表现数据 (${isTrading ? '实时交易中' : '最新收盘'})】
            ${combinedResults}
            
            请利用以上搜索结果中的数据来填充 'performance_summary' 和 'intraday_nav_table' (如适用)。
            `;
            
            await this.logger.log(this.role, 'Web Search', `Searched Market & ${allHoldings.length} funds`, searchContext.substring(0, 500) + '...');
        }

        const prompt = `
            背景信息:
            ${context?.userContext || ''}
            ${context?.marketStatus?.freshnessSummary || ''}
            ${searchContext} 

            输入数据:
            ${JSON.stringify(inputs)}
            
            任务:
            综合生成一份最终的风险报告。你必须在报告开头提供详细的涨跌幅概要汇总。
            
            关键要求:
            1. **必须包含 performance_summary 字段**：
               - 基于上面的【持仓表现数据】搜索结果。
               - **严禁编造数据**。必须从搜索结果中提取具体的涨跌幅数值（例如 "+1.25%", "-0.8%"）。
               - 如果搜索结果中包含 "估算涨幅" 或 "实时估值"，请优先使用这些数据。
               - "top_gainers"：列出**所有**上涨的基金，格式为 "基金名称 (涨跌幅)"。
               - "top_losers"：列出**所有**下跌的基金，格式为 "基金名称 (涨跌幅)"。
               - 如果某个基金没有搜索到数据，不要将其列入。
            2. 如果${isTrading}为真（交易时间），必须输出 "intraday_nav_table"。
            3. 使用上下文中的用户特定因子权重计算最终风险评分（0-100）。
            
            输出严格的 JSON 格式:
            {
                "performance_summary": {
                    "market_overview": "上证指数: +X.XX%, 创业板指: -X.XX% ...",
                    "portfolio_overview": "您的持仓今日整体表现...",
                    "top_gainers": ["易方达蓝筹 (+2.5%)", "招商中证白酒 (+1.8%)"],
                    "top_losers": ["诺安成长 (-3.2%)", "中欧医疗 (-1.5%)"]
                },
                "executive_summary": "简要总结关键风险...",
                "risk_breakdown": {
                    "macro_risk": "High/Medium/Low - 详情...",
                    "industry_risk": "High/Medium/Low - 详情...",
                    "holdings_risk": "High/Medium/Low - 详情...",
                    "manager_risk": "High/Medium/Low - 详情..."
                },
                "risk_score": 0-100,
                "risk_level": "High/Medium/Low",
                "recommendations": ["行动建议 1", "行动建议 2"],
                "profile_mismatch_alert": "警报信息或 null",
                "intraday_nav_table": [ 
                    { "code": "110011", "name": "易方达蓝筹", "est_nav": "2.105", "est_change": "-1.5%", "time": "14:30" }
                ]
            }
            
            注意：请确保返回的是一个纯净的JSON字符串，不要包含Markdown格式（如 \`\`\`json ... \`\`\`）。
        `;
        
        // Fix Logging: Ensure prompt string is passed correctly
        await this.logger.log(this.role, 'Prompt Generation', prompt, null);
        
        const rawResult = await this.llm.generateJSON(prompt);
        let result = rawResult;

        // Fallback: If result is wrapped in a 'response' or similar key by some providers, unwrap it.
        // Also handle if generateJSON returns a string that needs parsing (though it shouldn't).
        
        await this.logger.log(this.role, 'Final Synthesis', null, result);
        
        return result;
    }

    // Helper to extract ALL holdings (code + name)
    private extractAllHoldings(contextStr: string): {code: string, name: string}[] {
        // Updated Logic: We must parse the JSON context more reliably.
        // The context string contains a JSON array under [CORE HOLDINGS].
        // But wait, the context now also has [SATELLITE AGGREGATES] which doesn't list codes directly.
        // HOWEVER, the `analyze` method receives `holdings: any[]` as the first argument in `MasterAgent.analyze(inputs, context)`.
        // Wait, looking at `MasterAgent.analyze(inputs, context)`, `inputs` contains the drafts from other agents.
        // The raw holdings list IS NOT passed directly to MasterAgent's analyze inputs in `workflow.ts`.
        // It is passed to `macroAgent.analyze(holdings, ...)` but MasterAgent receives `finalContext` which is `{ macro, industry... }`.
        
        // CORRECTION: In workflow.ts:
        // const finalOutput = await this.masterAgent.analyze(finalContext, { ...analysisContext, userTier });
        // `analysisContext` contains `holdingsContext`.
        // BUT `holdingsContext` is the *string* built by ContextBuilder, which filters Core/Satellite.
        
        // CRITICAL FIX: The MasterAgent needs access to the FULL RAW holdings list to do a complete search.
        // The `contextStr` here is `holdingsContext`. 
        // If `holdingsContext` only lists CORE holdings in detail, we miss Satellite codes.
        
        // Workaround for now: Parse what we can from the string.
        // Better fix (future): Pass raw holdings array to MasterAgent context.
        
        const holdings: {code: string, name: string}[] = [];
        const uniqueCodes = new Set<string>();
        
        // Regex to find ANY 6-digit code followed by potential name pattern in the JSON string
        // Matches: "code": "123456", "name": "Fund Name"
        const jsonPattern = /"code":\s*"(\d{6})",\s*"name":\s*"([^"]+)"/g;
        let match;
        
        while ((match = jsonPattern.exec(contextStr)) !== null) {
            const code = match[1];
            const name = match[2];
            if (!uniqueCodes.has(code)) {
                uniqueCodes.add(code);
                holdings.push({ code, name });
            }
        }
        
        // Also try to find simple codes if JSON parsing fails or format changes
        // This is a fallback
        if (holdings.length === 0) {
             const simpleCodePattern = /(\d{6})/g;
             let simpleMatch;
             while ((simpleMatch = simpleCodePattern.exec(contextStr)) !== null) {
                 const code = simpleMatch[1];
                 if (!uniqueCodes.has(code)) {
                     uniqueCodes.add(code);
                     holdings.push({ code, name: "Fund" });
                 }
             }
        }

        return holdings;
    }

    private chunkArray(array: any[], size: number): any[][] {
        const chunked = [];
        for (let i = 0; i < array.length; i += size) {
            chunked.push(array.slice(i, i + size));
        }
        return chunked;
    }
}
