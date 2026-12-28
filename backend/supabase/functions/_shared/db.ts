import { createClient } from 'npm:@supabase/supabase-js@2';
import { adminKey } from './adminKey.ts';

/** Database client that bypasses RLS. Server use only. */
export const adminClient = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, adminKey((name) => Deno.env.get(name)), {
    auth: { persistSession: false },
  });
