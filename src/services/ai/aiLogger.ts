import { supabase } from '../../supabase/client';

export class AILogger {
    private reportId: string | null = null;

    constructor(reportId?: string) {
        if (reportId) this.reportId = reportId;
    }

    setReportId(id: string) {
        this.reportId = id;
    }

    async log(agentName: string, stepName: string, input: any, output: any) {
        if (!this.reportId) {
            console.warn("AILogger: Report ID not set, skipping DB log.");
            return;
        }

        try {
            // Truncate large inputs to save space/bandwidth if needed
            // Fix: Handle null/undefined gracefully
            const inputStr = input ? (typeof input === 'string' ? input : JSON.stringify(input)) : '';
            const outputStr = output ? (typeof output === 'string' ? output : JSON.stringify(output)) : '';

            const { error } = await supabase.from('ai_analysis_logs').insert({
                report_id: this.reportId,
                agent_name: agentName,
                step_name: stepName,
                input_context: inputStr.substring(0, 5000), // Limit size
                output_content: outputStr
            });

            if (error) console.error("AILogger Error:", error);
        } catch (e) {
            console.error("AILogger Exception:", e);
        }
    }
}
