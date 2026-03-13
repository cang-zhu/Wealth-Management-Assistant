import { supabase } from '../../supabase/client';
import { MasterAgent } from './agents'; // Use MasterAgent for search capabilities

/**
 * 基金分类规则与自动标签生成器
 * ...
 */

export class FundTagger {
    
    // Updated signature: accept MasterAgent instance for potential search
    static async autoTagFund(fundCode: string, fundName: string, masterAgent?: MasterAgent): Promise<any> {
        // 1. First, check DB cache (fund_catalog.tags)
        // Optimization: In a real app, we might query batch before loop. 
        // For now, let's assume the caller might have passed tags if they had them, 
        // or we check here. To avoid N+1 DB calls, we rely on the caller to check DB first ideally.
        // But for safety:
        const { data } = await supabase.from('fund_catalog').select('tags').eq('code', fundCode).single();
        if (data?.tags && Object.keys(data.tags).length > 0) {
            // Found cached tags, return them
            return data.tags;
        }

        // 2. Heuristic Rule-based Tagging (Fast, Zero Cost)
        let tags: any = {
            asset_class: this.detectAssetClass(fundName),
            strategy: this.detectStrategy(fundName),
            sub_type: this.detectSubType(fundName),
            themes: this.detectThemes(fundName)
        };

        // Enhanced Logic for Index Funds
        if (tags.strategy.includes('指数')) {
             tags.index_target = this.detectIndexTarget(fundName);
             tags.tracking_method = this.detectTrackingMethod(fundName);
        }

        // Enhanced Logic for QDII
        if (tags.asset_class.includes('QDII')) {
            tags.qdii_category = this.detectQDIICategory(fundName);
        }

        // 3. AI Verification / Search (If MasterAgent is provided and rules are uncertain)
        // For MVP, we only trigger search if asset class is ambiguous (e.g. just "Equity" but name is obscure)
        // Or we can ask Master Agent to "Confirm Tags" if it's a new fund.
        if (masterAgent) {
            // Optional: Use LLM to refine tags based on search
            // For now, we trust heuristics to save tokens, unless it's completely unknown.
            // Future expansion:
            // const verifiedTags = await masterAgent.verifyFundTags(fundName, tags);
            // tags = { ...tags, ...verifiedTags };
        }

        // Save to DB
        await supabase
            .from('fund_catalog')
            .upsert({ 
                code: fundCode, 
                name: fundName,
                tags: tags 
            }, { onConflict: 'code' });

        return tags;
    }

    private static detectAssetClass(name: string): string {
        if (name.includes('债') || name.includes('票息')) return '债券 (Bond)';
        if (name.includes('QDII') || name.includes('标普') || name.includes('纳斯达克') || name.includes('恒生')) return 'QDII (Overseas)';
        if (name.includes('货币') || name.includes('理财')) return '货币 (Money Market)';
        if (name.includes('股票') || name.includes('指数') || name.includes('ETF')) return '权益 (Equity)';
        if (name.includes('混合')) return '混合 (Hybrid)';
        return '权益 (Equity)'; // Default fallback
    }

    private static detectStrategy(name: string): string {
        if (name.includes('ETF') || name.includes('联接') || name.includes('指数')) {
            if (name.includes('增强')) return '增强指数 (Enhanced Index)';
            return '被动指数 (Passive Index)';
        }
        return '主动管理 (Active)';
    }

    // New: Specific for Index Funds
    private static detectTrackingMethod(name: string): string {
        if (name.includes('增强')) return '增强指数型';
        return '被动指数型';
    }

    // New: Specific for Index Funds Target
    private static detectIndexTarget(name: string): string {
        // Priority order matters
        if (name.includes('债') && name.includes('指数')) return '债券指数';
        if (name.includes('QDII') || name.includes('标普') || name.includes('纳斯达克') || name.includes('恒生') || name.includes('海外')) return '海外指数';
        
        // Size specific
        if (name.includes('沪深300') || name.includes('上证50') || name.includes('央企') || name.includes('大盘')) return '大盘指数';
        if (name.includes('中证500') || name.includes('中证1000') || name.includes('创业板') || name.includes('科创') || name.includes('中小')) return '中小盘指数';
        
        // Industry/Theme specific (If it hits specific sectors)
        const industryKeywords = ['医药', '科技', '消费', '军工', '新能源', '半导体', '银行', '证券', '环保', '传媒', 'AI', '红利'];
        if (industryKeywords.some(k => name.includes(k))) return '行业主题';

        // Broad Market
        if (name.includes('沪深') || name.includes('上证') || name.includes('深证') || name.includes('A股')) return '沪深指数';
        
        return '股票指数'; // Default fallback
    }

    // New: Specific for QDII
    private static detectQDIICategory(name: string): string {
        if (name.includes('商品') || name.includes('黄金') || name.includes('油') || name.includes('资源') || name.includes('抗通胀') || name.includes('REIT')) return '商品';
        if (name.includes('债')) {
            if (name.includes('股')) return '股债混合'; // Contains both
            return '债券';
        }
        if (name.includes('混合')) return '股债混合';
        
        // Regions
        if (name.includes('美国') || name.includes('标普') || name.includes('纳斯达克') || name.includes('道琼斯') || name.includes('罗素')) return '美国股票';
        if (name.includes('大中华') || name.includes('香港') || name.includes('恒生') || name.includes('H股') || name.includes('港股')) return '大中华区股票';
        if (name.includes('亚太') || name.includes('日本') || name.includes('印度') || name.includes('越南') || name.includes('韩国')) return '亚太股票';
        if (name.includes('全球') || name.includes('世界')) return '全球股票';

        return '全球股票'; // Default fallback
    }

    private static detectSubType(name: string): string {
        if (name.includes('纯债')) return '纯债';
        if (name.includes('可转债') || name.includes('转债')) return '可转债';
        if (name.includes('短债') || name.includes('中短债')) return '中短债';
        if (name.includes('红利') || name.includes('低波')) return '策略/红利';
        return '通用';
    }

    static detectThemes(name: string): string[] {
        const themes: string[] = [];
        if (name.includes('人工智能') || name.includes('AI') || name.includes('计算机') || name.includes('软件')) themes.push('AI/科技');
        if (name.includes('医药') || name.includes('医疗') || name.includes('生物') || name.includes('健康')) themes.push('医药健康');
        if (name.includes('消费') || name.includes('白酒') || name.includes('食品')) themes.push('大消费');
        if (name.includes('军工') || name.includes('国防')) themes.push('军工/高端制造');
        if (name.includes('新能源') || name.includes('光伏') || name.includes('电池') || name.includes('环保')) themes.push('新能源/碳中和');
        if (name.includes('黄金') || name.includes('有色') || name.includes('矿业')) themes.push('黄金/资源');
        if (name.includes('原油') || name.includes('石油') || name.includes('能源')) themes.push('能源/大宗');
        if (name.includes('美股') || name.includes('纳斯达克') || name.includes('标普')) themes.push('美股');
        if (name.includes('港股') || name.includes('恒生')) themes.push('港股');
        
        return themes.length > 0 ? themes : ['全市场'];
    }
}
