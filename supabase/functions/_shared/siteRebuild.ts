import type { DeliveryMode } from './deliveryEnvironment.ts';

// deno-lint-ignore no-explicit-any
export type RebuildService = any;
export const REBUILD_THROTTLE_MS = 60_000;

export interface RebuildResult {
  status: string;
  http: number;
  body: unknown;
  retryInMs?: number;
}

export async function markRebuildPending(service: RebuildService) {
  const now = new Date().toISOString();
  const { error } = await service.from('site_rebuild_state')
    .update({ pending: true, requested_at: now, updated_at: now }).eq('id', true);
  if (error) console.error('[rebuild] could not mark pending', error.message);
}

/**
 * Shared food/event queue. The fetch implementation is injectable for isolated simulated Cloudflare tests.
 * `mode` must be 'live' (production positively identified, see deliveryEnvironment.ts) before the
 * deploy hook is ever called; anything else keeps the rebuild owed and calls nothing.
 */
export async function flushRebuild(
  service: RebuildService,
  reason: string,
  options: { hook?: string; mode?: DeliveryMode; fetchImpl?: typeof fetch; now?: () => number },
): Promise<RebuildResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  const record = async (patch: Record<string, unknown>) =>
    service.from('site_rebuild_state').update({ ...patch, updated_at: new Date(now()).toISOString() }).eq('id', true);
  if (!options.hook) {
    await record({ last_status: 'not_configured' });
    return { status: 'not_configured', http: 200, body: { status: 'not_configured', pending: true } };
  }
  if (options.mode !== 'live') {
    // Draft, remix, local or unidentifiable backend: never reach Cloudflare. The
    // rebuild stays owed (pending is untouched) so nothing is lost if this is wrong.
    await record({ last_status: 'simulated_non_production' });
    return { status: 'simulated', http: 200, body: { status: 'simulated', pending: true } };
  }
  if (!/^https:\/\/api\.cloudflare\.com\//.test(options.hook)) {
    await record({ last_status: 'misconfigured', last_error: 'hook format' });
    return { status: 'misconfigured', http: 500, body: { status: 'misconfigured', pending: true } };
  }

  const cutoff = new Date(now() - REBUILD_THROTTLE_MS).toISOString();
  const nowIso = new Date(now()).toISOString();
  const { data: claimed } = await service.from('site_rebuild_state')
    .update({ pending: false, last_triggered_at: nowIso, updated_at: nowIso })
    .eq('id', true).eq('pending', true)
    .or(`last_triggered_at.is.null,last_triggered_at.lt.${cutoff}`).select('id');
  if (!claimed || claimed.length === 0) {
    const { data: state } = await service.from('site_rebuild_state').select('pending,last_triggered_at').eq('id', true).maybeSingle();
    if (!state?.pending) return { status: 'idle', http: 200, body: { status: 'already_included' } };
    const retryInMs = state.last_triggered_at
      ? new Date(state.last_triggered_at).getTime() + REBUILD_THROTTLE_MS - now() + 500
      : REBUILD_THROTTLE_MS;
    return { status: 'queued', http: 200, body: { status: 'queued', pending: true }, retryInMs };
  }

  try {
    const response = await fetchImpl(options.hook, { method: 'POST' });
    if (!response.ok) throw new Error(`http ${response.status}`);
    await record({ last_status: 'triggered', last_error: null, failed_attempts: 0 });
    return { status: 'triggered', http: 200, body: { status: 'triggered' } };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown';
    const { data: state } = await service.from('site_rebuild_state').select('failed_attempts').eq('id', true).maybeSingle();
    await record({
      pending: true, last_triggered_at: null, last_status: 'hook_failed',
      last_error: message.slice(0, 200), failed_attempts: (state?.failed_attempts ?? 0) + 1,
    });
    return { status: 'hook_failed', http: 502, body: { status: 'hook_failed', pending: true } };
  }
}
