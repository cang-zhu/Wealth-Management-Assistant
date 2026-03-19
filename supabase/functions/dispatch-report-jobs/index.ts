import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.21.0"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight request
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Create Supabase client with Service Role Key (required for admin tasks)
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // 1. Get current time window (HH:MM), adjusted for UTC -> Beijing Time (UTC+8)
    const now = new Date()
    
    // We want to find users whose report_time is approximately NOW.
    // report_time is stored as TIME type in DB (e.g., '14:45:00').
    // Postgres TIME is just a clock value, no date/timezone. 
    // We assume users set this time in Beijing Time (UTC+8).
    
    // Calculate current Beijing Time
    const beijingTime = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    
    // Check if today is a weekend (Saturday = 6, Sunday = 0)
    // We want to skip report generation on weekends (non-trading days)
    const dayOfWeek = beijingTime.getUTCDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
        console.log(`[Dispatcher] Skipping report generation: Today is weekend (Day ${dayOfWeek} Beijing Time).`);
        return new Response(
            JSON.stringify({ 
                success: true, 
                message: 'Skipped: Non-trading day (weekend)',
                timestamp: now.toISOString()
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }

    const currentHour = beijingTime.getUTCHours();
    const currentMinute = beijingTime.getUTCMinutes();
    
    // Construct a time window to handle cron drift or slight delays
    // We check if (currentHour:currentMinute) matches the user's setting.
    // Since cron runs every 5 mins, we can check a range or exact match if we round.
    // Let's format to HH:MM string for query.
    
    const timeString = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;
    
    console.log(`[Dispatcher] Running at UTC: ${now.toISOString()}, BJ Time: ${timeString}`);

    // 2. Find eligible users
    // We look for users where report_time is within the last 5 minutes window to ensure we catch them
    // But since report_time is just a string, exact match is tricky if cron is off by 1 min.
    // Strategy: 
    // - Use Postgres logic to find users where report_time matches current time truncated to minute.
    // - Or simpler: Select users where report_time = timeString (assuming cron hits e.g. 14:45 exactly)
    // - Better: Select users where report_time BETWEEN (now - 5min) AND now.
    
    // Let's try direct match first for MVP, assuming cron runs at :00, :05, etc.
    // And report_time is likely stored as '14:45:00'.
    // We'll search for users with report_time starting with our HH:MM.
    
    const { data: users, error } = await supabase
      .from('users')
      .select('id, report_time, subscription_tier')
      .ilike('report_time', `${timeString}%`); // Match 14:45%

    if (error) {
        console.error("Error fetching users:", error);
        throw error;
    }
    
    const usersToProcess = users || []; 

    console.log(`[Dispatcher] Found ${usersToProcess.length} users needing reports for time ${timeString}.`);

    // 3. Dispatch Tasks (Async invoke generation function for each user)
    const dispatchPromises = usersToProcess.map(async (user) => {
        console.log(`Triggering report for user ${user.id} (${user.subscription_tier})`);
        
        // Call the generate-risk-report function for this specific user
        // We use fetch directly to invoke another Edge Function
        await fetch(`${supabaseUrl}/functions/v1/generate-risk-report`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${supabaseServiceKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ user_id: user.id, tier: user.subscription_tier })
        });
    });

    await Promise.all(dispatchPromises);

    return new Response(
      JSON.stringify({ 
          success: true, 
          message: `Dispatched ${usersToProcess.length} jobs`,
          timestamp: now.toISOString()
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
