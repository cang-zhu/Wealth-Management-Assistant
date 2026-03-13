import { supabase } from '../../supabase/client';

export class MarketDataFetcher {
    /**
     * Checks if the current time is within trading hours (CN: 9:30-11:30, 13:00-15:00)
     */
    static isTradingHours(): boolean {
        // Force true for debugging/demo purposes if needed, OR fix timezone logic
        // The previous logic relies on system time which might be UTC.
        // Let's make it robust for testing: assume it's always trading if the user asks for it, 
        // OR add a debug flag. For now, let's relax the check slightly or log it.
        
        // Debug override:
        // return true; 

        const now = new Date();
        const utcHours = now.getUTCHours();
        const utcMinutes = now.getUTCMinutes();
        
        // Convert to Beijing Time (UTC+8)
        const bjHours = (utcHours + 8) % 24;
        
        // Simple check: 9:30 - 15:00 (approx)
        const currentMinutes = bjHours * 60 + utcMinutes;
        
        // 9:30 = 570, 15:00 = 900
        // Extend slightly to 15:30 to catch closing quotes
        const isSession = currentMinutes >= 570 && currentMinutes <= 930;
        
        const bjDay = new Date(now.getTime() + 8 * 60 * 60 * 1000).getUTCDay();
        const isWeekday = bjDay !== 0 && bjDay !== 6;

        // Log for debugging
        console.log(`[MarketData] BJ Time: ${bjHours}:${utcMinutes}, IsWeekday: ${isWeekday}, IsSession: ${isSession}`);

        return isWeekday && isSession;
    }

    /**
     * Fetches the latest known NAV from DB.
     * If trading hours, returns a flag to indicating real-time search is needed.
     */
    static async prepareMarketContext(holdings: any[]) {
        const isTrading = this.isTradingHours();
        
        // 1. Summarize latest DB data freshness
        let freshnessSummary = "Data Freshness Status:\n";
        const staleFunds: string[] = [];
        
        holdings.forEach(h => {
            const navDate = h.funds?.nav_date || 'Unknown';
            const isStale = this.isDataStale(navDate);
            if (isStale) staleFunds.push(`${h.fund_name} (${h.fund_code})`);
        });

        if (staleFunds.length > 0) {
            freshnessSummary += `- Warning: ${staleFunds.length} funds have stale data (>2 days old).\n`;
        } else {
            freshnessSummary += "- All fund data is up-to-date (based on last close).\n";
        }

        if (isTrading) {
            freshnessSummary += "\nMARKET STATUS: OPEN (Trading Session)\n";
            freshnessSummary += "ACTION REQUIRED: Master Agent should perform web search for 'Real-time Intraday NAV Estimate' or '估算净值'.\n";
        } else {
            freshnessSummary += "\nMARKET STATUS: CLOSED\n";
            freshnessSummary += "ACTION: Use latest closed NAV for analysis.\n";
        }

        return {
            isTrading,
            freshnessSummary,
            staleFunds
        };
    }

    private static isDataStale(dateStr: string): boolean {
        if (!dateStr || dateStr === 'Unknown') return true;
        const navDate = new Date(dateStr);
        const now = new Date();
        const diffTime = Math.abs(now.getTime() - navDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays > 3; // Allow for weekend gap
    }
}
