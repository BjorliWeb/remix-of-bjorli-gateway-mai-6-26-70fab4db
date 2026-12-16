
export interface FoodDeploymentTarget {
  locale: string;
  route: 'mat-og-drikke' | 'apningstider';
  path: string;
}

export interface FoodDeploymentFailure {
  path: string;
  reason: 'http' | 'network' | 'wrong_revision' | 'invalid_html';
}

/**
 * The twelve public documents that must carry the new food revision: Mat og drikke
 * and Åpningstider in each of the six languages.
 *
 * Written out here on purpose. Edge functions are bundled from supabase/functions
 * only, so this file must not import from src/ (that broke the food-deploy-verify
 * deploy with «Module not found»). src/lib/food/deployment.test.ts checks that this
 * table matches LOCALES, LOCALE_PREFIX and ROUTE_SLUGS in src/i18n, so the two
 * cannot drift apart unnoticed.
 */
export const FOOD_DEPLOYMENT_PATHS: readonly FoodDeploymentTarget[] = [
  { locale: 'no', route: 'mat-og-drikke', path: '/mat-og-drikke/' },
  { locale: 'no', route: 'apningstider', path: '/apningstider/' },
  { locale: 'en', route: 'mat-og-drikke', path: '/en/food-and-drink/' },
  { locale: 'en', route: 'apningstider', path: '/en/opening-hours/' },
  { locale: 'de', route: 'mat-og-drikke', path: '/de/essen-und-trinken/' },
  { locale: 'de', route: 'apningstider', path: '/de/oeffnungszeiten/' },
  { locale: 'nl', route: 'mat-og-drikke', path: '/nl/eten-en-drinken/' },
  { locale: 'nl', route: 'apningstider', path: '/nl/openingstijden/' },
  { locale: 'da', route: 'mat-og-drikke', path: '/da/mad-og-drikke/' },
  { locale: 'da', route: 'apningstider', path: '/da/aabningstider/' },
  { locale: 'sv', route: 'mat-og-drikke', path: '/sv/mat-och-dryck/' },
  { locale: 'sv', route: 'apningstider', path: '/sv/oppettider/' },
];

export function foodDeploymentPaths(): FoodDeploymentTarget[] {
  return FOOD_DEPLOYMENT_PATHS.map((target) => ({ ...target }));
}

export function safeFoodSiteOrigin(value: string): string {
  const url = new URL(value);
  const loopback = ['127.0.0.1', 'localhost', '::1'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(loopback && url.protocol === 'http:'))
    || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('invalid_food_site_origin');
  }
  return url.origin;
}

/** Verify the deployed bytes, never merely a successful build or hook response. */
export async function verifyFoodDeployment(options: {
  origin: string;
  revisionId: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<{ ok: boolean; checked: number; failures: FoodDeploymentFailure[] }> {
  const origin = safeFoodSiteOrigin(options.origin);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 8_000;
  const checks = await Promise.all(foodDeploymentPaths().map(async (target): Promise<FoodDeploymentFailure | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(new URL(target.path, origin), {
        headers: { Accept: 'text/html' }, redirect: 'error', signal: controller.signal,
      });
      if (!response.ok) return { path: target.path, reason: 'http' };
      const html = await response.text();
      if (html.length < 5000 || html.includes('data-food-revision="undefined"')) {
        return { path: target.path, reason: 'invalid_html' };
      }
      if (!html.includes(`data-food-revision="${options.revisionId}"`)) {
        return { path: target.path, reason: 'wrong_revision' };
      }
      return null;
    } catch {
      return { path: target.path, reason: 'network' };
    } finally {
      clearTimeout(timer);
    }
  }));
  const failures = checks.filter((item): item is FoodDeploymentFailure => item !== null);
  return { ok: failures.length === 0, checked: checks.length, failures };
}
