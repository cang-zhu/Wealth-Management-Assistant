import { RiskAnalysisWorkflow } from './ai/workflow';
import { supabase } from '../supabase/client';

export const triggerRiskAnalysis = async (userId: string) => {
    try {
        // 1. Get User Tier
        const { data: user, error } = await supabase
            .from('users')
            .select('subscription_tier')
            .eq('id', userId)
            .single();
            
        if (error) throw error;

        // 2. Run Workflow
        const workflow = new RiskAnalysisWorkflow();
        const result = await workflow.runWorkflow(userId, user.subscription_tier);
        
        return { success: true, data: result };
    } catch (error) {
        console.error("Risk Analysis Trigger Failed:", error);
        return { success: false, error: error };
    }
};
