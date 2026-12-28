/**
 * Server key for the database. New Supabase projects provide a JSON dictionary
 * in SUPABASE_SECRET_KEYS; older ones provide SUPABASE_SERVICE_ROLE_KEY.
 */
export function adminKey(env: (name: string) => string | undefined): string {
  const keys = env('SUPABASE_SECRET_KEYS');
  const key = (keys ? JSON.parse(keys).default : undefined) ?? env('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) throw new Error('SUPABASE_SECRET_KEYS is missing');
  return key;
}
