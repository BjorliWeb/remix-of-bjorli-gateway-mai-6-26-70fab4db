/**
 * One fail-closed decision for every outbound side effect the food editor can
 * cause (real invitation emails, the Cloudflare Pages deploy hook).
 *
 * External calls are allowed only when the backend can positively identify
 * itself as the production project. Drafts, remixes, local stacks, tests and
 * anything that cannot be identified safely (missing, malformed or unexpected
 * SUPABASE_URL) are simulated: nothing leaves the backend.
 *
 * Node- and Deno-safe (no Deno globals), so vitest covers the same code the
 * edge functions run.
 */
export const PRODUCTION_SUPABASE_HOST = 'bbcondnkfxkylfmlektf.supabase.co';

export type DeliveryMode = 'live' | 'simulated';

export function deliveryMode(supabaseUrl: string | null | undefined): DeliveryMode {
  if (!supabaseUrl) return 'simulated';
  let url: URL;
  try { url = new URL(supabaseUrl); } catch { return 'simulated'; }
  if (url.protocol !== 'https:' || url.port !== '' || url.username || url.password) return 'simulated';
  return url.hostname.toLowerCase() === PRODUCTION_SUPABASE_HOST ? 'live' : 'simulated';
}
