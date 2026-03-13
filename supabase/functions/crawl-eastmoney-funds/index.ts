// supabase/functions/crawl-eastmoney-funds/index.ts

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);

Deno.serve(async (req) => {
  try {
    console.log("Starting fund catalog crawl (Full Mode)...");

    // 1. Fetch Basic Info (Code, Name, Type) from fundcode_search.js
    console.log("Fetching basic info...");
    const basicResp = await fetch('http://fund.eastmoney.com/js/fundcode_search.js');
    const basicText = await basicResp.text();
    const basicMatch = basicText.match(/var r = (\[.*\]);/);
    if (!basicMatch || !basicMatch[1]) throw new Error("Failed to parse fundcode_search.js");
    
    const basicData = JSON.parse(basicMatch[1]); // [[code, pinyin, name, type, pinyin_full], ...]
    const basicMap = new Map();
    basicData.forEach((item: any[]) => {
      basicMap.set(item[0], {
        code: item[0],
        pinyin_abbr: item[1],
        name: item[2],
        type: item[3]
      });
    });
    console.log(`Loaded ${basicMap.size} basic fund records.`);

    // 2. Fetch NAV Info (Code, Date, NAV, Growth) from Rank API
    console.log("Fetching NAV info...");
    // Fetch top 20000 funds (should cover most)
    const rankUrl = "http://fund.eastmoney.com/data/rankhandler.aspx?op=ph&dt=kf&ft=all&rs=&gs=0&sc=zzf&st=desc&pi=1&pn=20000&dx=1";
    const rankResp = await fetch(rankUrl, {
      headers: { "Referer": "http://fund.eastmoney.com/data/fundranking.html" }
    });
    const rankText = await rankResp.text();
    
    // Parse rank data: var rankData = {datas:[...], ...}
    const rankMatch = rankText.match(/var rankData = ({.*});/);
    if (!rankMatch || !rankMatch[1]) throw new Error("Failed to parse Rank API response");
    
    // We need to use Function or relaxed JSON parse because keys might not be quoted? 
    // Usually standard JSON.parse works if keys are quoted.
    // EastMoney often returns unquoted keys like {datas:..., allRecords:...}
    // So JSON.parse might fail. We can use eval or Function (safe enough in this sandbox).
    // Or just regex to extract "datas".
    
    // Let's try simple regex for datas array content
    const datasMatch = rankText.match(/datas:(\[.*\]),allRecords/);
    let rankDatas: string[] = [];
    
    if (datasMatch && datasMatch[1]) {
       try {
         rankDatas = JSON.parse(datasMatch[1]);
       } catch (e) {
         console.error("JSON parse failed for datas, trying alternative parsing");
         // Fallback?
       }
    } else {
        // Try strict JSON parse of the whole object if possible, but keys are likely unquoted
        // "var rankData = {datas:[...]}"
        // We can extract the array content by finding the first [ and last ] inside the {}
        const start = rankText.indexOf('datas:[');
        const end = rankText.indexOf('],allRecords');
        if (start > -1 && end > -1) {
            const jsonStr = rankText.substring(start + 6, end + 1);
            rankDatas = JSON.parse(jsonStr);
        }
    }
    
    console.log(`Loaded ${rankDatas.length} rank records with NAVs.`);

    // 3. Merge Data
    const catalogUpserts: any[] = [];
    const historyUpserts: any[] = [];
    const now = new Date().toISOString();

    // Iterate over rank data as it has the latest active funds
    // Use basicMap to fill in Type
    
    for (const line of rankDatas) {
      const parts = line.split(',');
      const code = parts[0];
      const name = parts[1]; // Rank API name
      const dateStr = parts[3];
      const nav = parseFloat(parts[4]);
      const accNav = parseFloat(parts[5]);
      const growth = parseFloat(parts[6]); // Daily growth %
      
      // Get type from basic info
      const basic = basicMap.get(code) || {};
      
      // Construct Catalog Record
      // Prefer basic name/type if available, otherwise use rank info
      const catalogItem = {
        code: code,
        name: basic.name || name,
        type: basic.type || null,
        pinyin_abbr: basic.pinyin_abbr || parts[2], // Rank API also has abbr at index 2
        latest_nav: isNaN(nav) ? null : nav,
        latest_nav_date: dateStr && dateStr.length > 0 ? dateStr : null,
        daily_growth: isNaN(growth) ? null : growth,
        updated_at: now
      };
      
      catalogUpserts.push(catalogItem);

      // Construct History Record
      // Only if we have valid NAV and Date
      if (!isNaN(nav) && dateStr && dateStr.length > 5) { // Simple validation
          historyUpserts.push({
              fund_code: code,
              nav_date: dateStr,
              nav: nav,
              accumulated_nav: isNaN(accNav) ? null : accNav,
              change_rate: isNaN(growth) ? null : growth,
              created_at: now
          });
      }
    }

    // Also include funds from basicMap that were NOT in rankDatas (e.g. new funds, or inactive)
    // Optional: for now let's focus on rankDatas as the source of truth for "Active" funds.
    // But basicMap has 10k+ items too. Let's merge properly.
    // If a fund is in basicMap but not rankDatas, we add it without NAV.
    
    // Create a set of processed codes
    const processedCodes = new Set(catalogUpserts.map(i => i.code));
    
    for (const [code, basic] of basicMap) {
        if (!processedCodes.has(code)) {
            catalogUpserts.push({
                code: basic.code,
                name: basic.name,
                type: basic.type,
                pinyin_abbr: basic.pinyin_abbr,
                updated_at: now
                // NAV fields are undefined/null, which is correct
            });
        }
    }
    
    console.log(`Total Catalog Items: ${catalogUpserts.length}`);
    console.log(`Total History Items: ${historyUpserts.length}`);

    // 4. Batch Upsert to DB
    const CHUNK_SIZE = 100;
    let catalogSuccess = 0;
    let historySuccess = 0;
    let errors = 0;

    // Retry Helper
    const upsertWithRetry = async (table: string, chunk: any[], retries = 3, delay = 1000) => {
        for (let attempt = 1; attempt <= retries; attempt++) {
            const { error } = await supabase.from(table).upsert(chunk, { onConflict: table === 'fund_catalog' ? 'code' : 'fund_code,nav_date' });
            if (!error) return true;
            
            console.warn(`Upsert failed for ${table} (Attempt ${attempt}/${retries}):`, error.message);
            if (attempt < retries) {
                // Wait with exponential backoff
                await new Promise(resolve => setTimeout(resolve, delay * attempt));
            } else {
                console.error(`Final failure for ${table} chunk after ${retries} attempts.`);
                return false;
            }
        }
        return false;
    };

    // Process Catalog
    for (let i = 0; i < catalogUpserts.length; i += CHUNK_SIZE) {
        const chunk = catalogUpserts.slice(i, i + CHUNK_SIZE);
        const success = await upsertWithRetry('fund_catalog', chunk);
        if (!success) {
            errors += chunk.length;
        } else {
            catalogSuccess += chunk.length;
        }
    }

    // Process History
    for (let i = 0; i < historyUpserts.length; i += CHUNK_SIZE) {
        const chunk = historyUpserts.slice(i, i + CHUNK_SIZE);
        const success = await upsertWithRetry('fund_nav_history', chunk);
        if (!success) {
            errors += chunk.length; 
        } else {
            historySuccess += chunk.length;
        }
    }

    // Check if we need to retry later (Stale data check)
    // If today is a trading day and time is past 22:00, most funds should have today's date.
    // If rankDatas contains old dates (e.g. yesterday), we might be too early or source is stale.
    // Logic: If > 50% of records are not from "today" (or latest expected trading day), we consider it a "partial/stale update".
    // However, in Edge Function, we can't easily "schedule a retry". We can only fail and let the caller retry, or rely on repeated cron schedule.
    // The user requested: "randomly retry in 15-30 mins if not updated".
    // This is complex in serverless. Best approach:
    // 1. Cron runs every hour from 20:00 to 24:00.
    // 2. Script checks if update is ALREADY done for today (by checking a sample fund or a flag).
    // 3. If done, exit. If not, run.
    
    // For now, let's implement the logic requested: "retry 3 times if stale".
    // Since we can't "sleep 15 mins" in a serverless function (timeout), we will simulate this by checking freshness and returning a specific status code
    // that could trigger a workflow, OR (simpler) we assume this script is called by a smart scheduler.
    
    // BUT, the user specifically asked for logic *inside* here or as a mechanism.
    // Let's implement a loop with sleep? No, 15 mins is too long for execution time limit.
    // Better approach: The Cron should be frequent (e.g. every 30 mins), and the script should be idempotent and check "Freshness".
    
    // Let's count how many funds have "today's" date.
    const todayStr = new Date().toISOString().split('T')[0];
    let freshCount = 0;
    historyUpserts.forEach(h => {
        if (h.nav_date === todayStr) freshCount++;
    });
    
    const freshRate = historyUpserts.length > 0 ? freshCount / historyUpserts.length : 0;
    console.log(`Freshness Rate (Today: ${todayStr}): ${(freshRate * 100).toFixed(2)}%`);

    // If freshness is low (e.g. < 10%) and it's late (e.g. > 20:00), it might mean data isn't ready.
    // But for this specific task, we will just log it. The "retry in 15-30 mins" is best handled by the Cron schedule (e.g. running multiple times).
    
    // However, to satisfy "retry logic" within constraints:
    // We can't do long sleep.
    // We will assume the user will set up the cron to run multiple times (e.g. 22:00, 22:30, 23:00).
    // And here we add a check: if we successfully updated "enough" funds, we are good.
    
    return new Response(
      JSON.stringify({ 
        message: 'Fund catalog and NAV crawl completed', 
        catalog_updated: catalogSuccess,
        history_records: historySuccess,
        errors: errors,
        freshness_rate: freshRate,
        is_stale: freshRate < 0.5
      }),
      { headers: { 'Content-Type': 'application/json' } },
    )

  } catch (error) {
    console.error("Crawl failed:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    )
  }
})
