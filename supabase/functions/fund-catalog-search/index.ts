// supabase/functions/fund-catalog-search/index.ts

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!; // Use anon key for search
const supabase = createClient(supabaseUrl, supabaseKey);

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const query = url.searchParams.get('q');

  if (!query) {
    return new Response(JSON.stringify([]), { headers: { 'Content-Type': 'application/json' } });
  }

  // Search by code (exact or prefix) OR name (partial) OR pinyin (partial)
  const { data, error } = await supabase
    .from('fund_catalog')
    .select('code, name, type, pinyin_abbr')
    .or(`code.ilike.${query}%,name.ilike.%${query}%,pinyin_abbr.ilike.%${query}%`)
    .limit(10);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
})
