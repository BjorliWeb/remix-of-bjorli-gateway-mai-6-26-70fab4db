/**
 * The site's own Supabase project, independent of Lovable Cloud.
 *
 * The project reference is public (it is part of every URL the browser calls).
 * Shared by React and the build scripts, so keep this file free of
 * `import.meta.env` and browser APIs. Backend code: /backend/supabase.
 */
export const BACKEND_PROJECT_REF: string = 'wgdfawhrzhqnbbuazzup';

export const backendHost = (ref: string = BACKEND_PROJECT_REF): string => {
  if (!ref) throw new Error('BACKEND_PROJECT_REF is not set in src/lib/backend/config.ts');
  return `${ref}.supabase.co`;
};

export const functionUrl = (name: string, ref: string = BACKEND_PROJECT_REF): string =>
  `https://${backendHost(ref)}/functions/v1/${name}`;
