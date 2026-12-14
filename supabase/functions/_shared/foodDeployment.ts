import { LOCALES, LOCALE_PREFIX } from '../../../src/i18n/locales/types.ts';
import { ROUTE_SLUGS } from '../../../src/i18n/routes.ts';

export interface FoodDeploymentTarget {
  locale: string;
  route: 'mat-og-drikke' | 'apningstider';
  path: string;
}

export interface FoodDeploymentFailure {
  path: string;
  reason: 'http' | 'network' | 'wrong_revision' | 'invalid_html';
}

export function foodDeploymentPaths(): FoodDeploymentTarget[] {
  return LOCALES.flatMap((locale) => (['mat-og-drikke', 'apningstider'] as const).map((route) => ({
    locale,
    route,
    path: `${LOCALE_PREFIX[locale]}/${ROUTE_SLUGS[route][locale]}/`,
  })));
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
