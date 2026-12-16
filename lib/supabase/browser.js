import { createClient } from '@supabase/supabase-js';

let browserClient;
export function getSupabaseBrowserClient() {
  if (!browserClient) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error('Customer account service is not configured yet.');
    browserClient = createClient(url, key);
  }
  return browserClient;
}
