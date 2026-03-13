// supabase/functions/daily-nav-update/index.ts

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Configuration for External Data Source (e.g., AkShare wrapper or direct API)
const DATA_SOURCE_URL = 'https://api.example.com/all-funds-nav'; // Replace with real source

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);

Deno.serve(async (req) => {
  try {
    // 1. Fetch all funds that users are holding (Optimization: only update active funds)
    const { data: activeFunds, error: fundsError } = await supabase
      .from('funds')
      .select('code');

    if (fundsError) throw fundsError;

    const activeCodes = activeFunds.map(f => f.code);
    console.log(`Starting update for ${activeCodes.length} active funds...`);

    // 2. Fetch latest NAV data from external source
    // In a real scenario, you might fetch a full list or batch query specific codes
    // Here we simulate fetching data for active codes
    const updates = [];
    const today = new Date().toISOString().split('T')[0];

    for (const code of activeCodes) {
        // Mock fetching external data
        // const externalData = await fetch(`${DATA_SOURCE_URL}?code=${code}`);
        const mockNav = (1 + Math.random()).toFixed(4);
        const mockChangeRate = (Math.random() - 0.5) * 0.02;

        updates.push({
            p_fund_code: code,
            p_nav: parseFloat(mockNav),
            p_nav_date: today,
            p_accumulated_nav: parseFloat(mockNav), // Simplified
            p_change_rate: mockChangeRate
        });
    }

    // 3. Process updates using the secure database function
    let successCount = 0;
    for (const update of updates) {
        const { error } = await supabase.rpc('archive_daily_nav', update);
        if (error) {
            console.error(`Failed to update ${update.p_fund_code}:`, error);
        } else {
            successCount++;
        }
    }

    return new Response(
      JSON.stringify({ 
          message: 'Daily NAV update completed', 
          total: activeCodes.length,
          updated: successCount 
      }),
      { headers: { 'Content-Type': 'application/json' } },
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }
})
