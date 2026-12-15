import { describe, expect, it } from 'vitest';
import { flushRebuild } from '../../../supabase/functions/_shared/siteRebuild';

function mockService(options: { claimed: unknown[]; state?: Record<string, unknown> }) {
  const patches: Record<string, unknown>[] = [];
  const filters: string[] = [];
  const from = () => ({
    didUpdate: false,
    update(patch: Record<string, unknown>) { this.didUpdate = true; patches.push(patch); return this; },
    eq(column: string, value: unknown) { filters.push(`${column}=${String(value)}`); return this; },
    or(value: string) { filters.push(value); return this; },
    select() { return this.didUpdate ? Promise.resolve({ data: options.claimed }) : this; },
    maybeSingle() { return Promise.resolve({ data: options.state ?? null }); },
  });
  return { patches, filters, from };
}

describe('shared food and event rebuild queue', () => {
  it('leaves a second request pending inside the atomic 60-second claim window without another hook call', async () => {
    const now = Date.parse('2026-12-14T12:00:00Z');
    const service = mockService({ claimed: [], state: { pending: true, last_triggered_at: '2026-12-14T11:59:30Z' } });
    let calls = 0;
    const result = await flushRebuild(service, 'food_publish', { hook: 'https://api.cloudflare.com/simulated', mode: 'live', now: () => now,
      fetchImpl: async () => { calls += 1; return new Response(null, { status: 204 }); } });
    expect(result.status).toBe('queued');
    expect(result.retryInMs).toBe(30500);
    expect(calls).toBe(0);
    expect(service.filters).toContain('pending=true');
  });

  it('keeps the rebuild owed and permits retry after a simulated Cloudflare failure', async () => {
    const service = mockService({ claimed: [{ id: true }], state: { failed_attempts: 2 } });
    const result = await flushRebuild(service, 'food_publish', { hook: 'https://api.cloudflare.com/simulated', mode: 'live',
      fetchImpl: async () => new Response(null, { status: 503 }) });
    expect(result).toMatchObject({ status: 'hook_failed', http: 502 });
    expect(service.patches.at(-1)).toMatchObject({ pending: true, last_triggered_at: null, last_status: 'hook_failed', failed_attempts: 3 });
  });

  it('marks a successful simulated hook call triggered', async () => {
    const service = mockService({ claimed: [{ id: true }] });
    const result = await flushRebuild(service, 'publish', { hook: 'https://api.cloudflare.com/simulated', mode: 'live',
      fetchImpl: async () => new Response(null, { status: 204 }) });
    expect(result.status).toBe('triggered');
    expect(service.patches.at(-1)).toMatchObject({ last_status: 'triggered', last_error: null, failed_attempts: 0 });
  });

  it('never calls fetch without a configured hook', async () => {
    const service = mockService({ claimed: [] });
    let calls = 0;
    const result = await flushRebuild(service, 'food_publish', { fetchImpl: async () => { calls += 1; return new Response(); } });
    expect(result.status).toBe('not_configured');
    expect(calls).toBe(0);
  });

  it('never calls the hook when the backend is not identified as production', async () => {
    for (const mode of [undefined, 'simulated'] as const) {
      const service = mockService({ claimed: [{ id: true }] });
      let calls = 0;
      const result = await flushRebuild(service, 'food_publish', { hook: 'https://api.cloudflare.com/simulated', mode,
        fetchImpl: async () => { calls += 1; return new Response(null, { status: 204 }); } });
      expect(result).toMatchObject({ status: 'simulated', http: 200 });
      expect(calls).toBe(0);
      // The owed rebuild is not claimed, so pending stays true.
      expect(service.patches).toEqual([{ last_status: 'simulated_non_production', updated_at: expect.any(String) }]);
    }
  });
});
