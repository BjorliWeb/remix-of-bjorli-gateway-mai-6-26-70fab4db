import { describe, expect, it } from 'vitest';
import { foodDeploymentPaths, safeFoodSiteOrigin, verifyFoodDeployment } from '../../../supabase/functions/_shared/foodDeployment';

const REVISION = '30b8c75a-5f59-4890-820d-d6bf84240ec7';
const html = (revision = REVISION) => `<html><body>${'x'.repeat(5001)}<main data-food-revision="${revision}"></main></body></html>`;

describe('production food deployment verification', () => {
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
