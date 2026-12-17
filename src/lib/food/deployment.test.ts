import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LOCALES, LOCALE_PREFIX } from '@/i18n/locales/types';
import { ROUTE_SLUGS } from '@/i18n/routes';
import { foodDeploymentPaths, safeFoodSiteOrigin, verifyFoodDeployment } from '../../../supabase/functions/_shared/foodDeployment';

const REVISION = '30b8c75a-5f59-4890-820d-d6bf84240ec7';
const html = (revision = REVISION) => `<html><body>${'x'.repeat(5001)}<main data-food-revision="${revision}"></main></body></html>`;

describe('production food deployment verification', () => {
  it('lists exactly the paths the site routes define (the edge function cannot import src/)', () => {
    const expected = LOCALES.flatMap((locale) => (['mat-og-drikke', 'apningstider'] as const).map((route) => ({
      locale, route, path: `${LOCALE_PREFIX[locale]}/${ROUTE_SLUGS[route][locale]}/`,
    })));
    expect(foodDeploymentPaths()).toEqual(expected);
  });

  it('imports nothing from outside supabase/functions, so the edge function can be bundled', () => {
    const dir = resolve(__dirname, '../../../supabase/functions');
    for (const file of ['_shared/foodDeployment.ts', 'food-deploy-verify/index.ts']) {
      const source = readFileSync(resolve(dir, file), 'utf8');
      const local = [...source.matchAll(/from\s+['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
      for (const spec of local) expect(resolve(dir, file, '..', spec).startsWith(dir), `${file} → ${spec}`).toBe(true);
    }
  });

  it('checks exactly one Mat og drikke and one Åpningstider document for each of six languages', async () => {
    const requested: string[] = [];
    const result = await verifyFoodDeployment({ origin: 'https://pages.example', revisionId: REVISION,
      fetchImpl: async (input) => { requested.push(String(input)); return new Response(html()); } });
    expect(result).toEqual({ ok: true, checked: 12, failures: [] });
    expect(new Set(requested).size).toBe(12);
    expect(foodDeploymentPaths().map((item) => item.path)).toContain('/en/food-and-drink/');
    expect(foodDeploymentPaths().map((item) => item.path)).toContain('/sv/oppettider/');
  });

  it('does not activate when one simulated Cloudflare response still serves the previous revision', async () => {
    const result = await verifyFoodDeployment({ origin: 'https://pages.example', revisionId: REVISION,
      fetchImpl: async (input) => new Response(String(input).includes('/en/opening-hours/') ? html('old-revision') : html()) });
    expect(result.ok).toBe(false);
    expect(result.checked).toBe(12);
    expect(result.failures).toEqual([{ path: '/en/opening-hours/', reason: 'wrong_revision' }]);
  });

  it('fails closed on simulated Cloudflare HTTP and network failures', async () => {
    const http = await verifyFoodDeployment({ origin: 'https://pages.example', revisionId: REVISION,
      fetchImpl: async () => new Response('no', { status: 503 }) });
    expect(http.ok).toBe(false);
    expect(http.failures.every((failure) => failure.reason === 'http')).toBe(true);
    const network = await verifyFoodDeployment({ origin: 'https://pages.example', revisionId: REVISION,
      fetchImpl: async () => { throw new TypeError('simulated network failure'); } });
    expect(network.ok).toBe(false);
    expect(network.failures.every((failure) => failure.reason === 'network')).toBe(true);
  });

  it('rejects credentialed, non-HTTPS and non-root production origins', () => {
    expect(() => safeFoodSiteOrigin('http://pages.example')).toThrow('invalid_food_site_origin');
    expect(() => safeFoodSiteOrigin('https://user@pages.example')).toThrow('invalid_food_site_origin');
    expect(() => safeFoodSiteOrigin('https://pages.example/private')).toThrow('invalid_food_site_origin');
    expect(safeFoodSiteOrigin('http://127.0.0.1:4321')).toBe('http://127.0.0.1:4321');
  });
});
