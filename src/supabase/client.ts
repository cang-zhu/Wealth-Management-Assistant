
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

// Clean the key: Trim whitespace or newlines which might cause 'Invalid API Key'
const cleanKey = supabaseAnonKey.trim();

export const supabase = createClient(supabaseUrl, cleanKey);
