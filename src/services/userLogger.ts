import { supabase } from '../supabase/client';

export type UserActionType = 
    | 'login'
    | 'page_view'
    | 'trade_buy'
    | 'trade_sell'
    | 'report_view'
    | 'risk_config_update'
    | 'module_click'; // e.g., clicking on Macro Analysis

export const logUserAction = async (
    userId: string, 
    actionType: UserActionType, 
    details: any = {}
) => {
    try {
        // 1. Check Consent First (Optional: Can cache this in local storage/session to avoid DB hit every time)
        // For strict privacy, we check DB or assume frontend state passed in.
        // To be efficient, let's assume the caller checks consent OR we do a quick check if not cached.
        
        // Actually, let's just log. The ANALYSIS layer will filter based on consent.
        // OR better: Don't even log if no consent.
        
        const { data: user } = await supabase
            .from('users')
            .select('data_collection_consent')
            .eq('id', userId)
            .single();

        if (!user?.data_collection_consent) {
            // User has NOT consented. Do not log behavior.
            return;
        }

        // 2. Insert Log
        const { error } = await supabase.from('user_action_logs').insert({
            user_id: userId,
            action_type: actionType,
            action_details: details
        });

        if (error) console.error("Failed to log action:", error);
    } catch (err) {
        console.error("Logger error:", err);
    }
};
