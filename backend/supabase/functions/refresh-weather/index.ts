// Scheduled Google Weather refresh for Bjorli. The ONLY place that calls Google.
//
// pg_cron calls this every 10 minutes (see migrations/*_weather.sql). Most calls
// do nothing: hourly data is fetched when it is 45 minutes old, daily data at
// 07, 12 and 19 Oslo time. Normal use is about 32 Google calls a day. The short
// interval means a failed fetch is retried within 10 minutes.
//
// Google EEA terms 23.3: hourly values may be cached for 1 hour and daily values
// for 24 hours. Expired values are deleted, also when the refresh fails.

import { adminClient } from '../_shared/db.ts';
import { dailyIsDue, mapDay, mapHour, obj, type Rec } from '../_shared/weather.ts';

/** Owner-confirmed Bjorli base point (Google Maps). Do not parameterise. */
const LATITUDE = 62.2654301;
const LONGITUDE = 8.2129572;

const MINUTE = 60_000;
const TICKET_TTL_MS = 2 * MINUTE;

const KINDS = {
  hourly: {
    path: 'forecast/hours:lookup',
    params: { hours: '24', pageSize: '24' },
    toPayload: (r: Rec) => ({ hours: list(r.forecastHours).slice(0, 24).map(mapHour) }),
    minAgeMinutes: 45,
    ttlMs: 60 * MINUTE,
  },
  daily: {
    path: 'forecast/days:lookup',
    params: { days: '7', pageSize: '7' },
    toPayload: (r: Rec) => ({ days: list(r.forecastDays).slice(0, 7).map(mapDay) }),
    minAgeMinutes: 240,
    ttlMs: 24 * 60 * MINUTE,
  },
} as const;

type Kind = keyof typeof KINDS;
type Db = ReturnType<typeof adminClient>;

function list(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error('weather_upstream_empty');
  return value;
}

const iso = (ms: number) => new Date(ms).toISOString();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function googleGet(path: string, key: string, params: Record<string, string>): Promise<Rec> {
  const url = new URL(`https://weather.googleapis.com/v1/${path}`);
  url.search = new URLSearchParams({
    key,
    'location.latitude': String(LATITUDE),
    'location.longitude': String(LONGITUDE),
    unitsSystem: 'METRIC',
    ...params,
  }).toString();

  // Errors below never include the URL, because it carries the key.
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) }).catch(() => {
    throw new Error('weather_upstream_unreachable');
  });
  if (!res.ok) {
    console.error(`Google Weather ${path} failed [${res.status}]: ${(await res.text()).slice(0, 500)}`);
    throw new Error(`weather_upstream_${res.status}`);
  }
  return obj(await res.json());
}

/** True when this call won the row lock and should fetch from Google. */
async function claim(db: Db, kind: Kind): Promise<boolean> {
  const { data, error } = await db.rpc('claim_weather_refresh', {
    p_kind: kind,
    p_min_age: `${KINDS[kind].minAgeMinutes} minutes`,
  });
  if (error) throw new Error(`lock_failed: ${error.message}`);
  return data === true;
}

async function refresh(db: Db, kind: Kind, key: string) {
  if (!(await claim(db, kind))) return { kind, status: 'fresh_or_locked' };

  const { path, params, toPayload, ttlMs } = KINDS[kind];
  try {
    const payload = toPayload(await googleGet(path, key, params));
    const fetchedAt = Date.now();
    const { error } = await db
      .from('weather_snapshot')
      .update({
        payload,
        fetched_at: iso(fetchedAt),
        expires_at: iso(fetchedAt + ttlMs),
        error_count: 0,
        last_error: null,
        locked_at: null,
        updated_at: iso(fetchedAt),
      })
      .eq('kind', kind);
    if (error) throw new Error(`store_failed: ${error.message}`);
    return { kind, status: 'updated' };
  } catch (e) {
    const message = (e instanceof Error ? e.message : 'weather_failed').slice(0, 200);
    console.error(`refresh-weather ${kind} failed: ${message}`);
    const { data: row } = await db
      .from('weather_snapshot')
      .select('expires_at, error_count')
      .eq('kind', kind)
      .maybeSingle();
    const expired = !row?.expires_at || new Date(row.expires_at).getTime() <= Date.now();
    await db
      .from('weather_snapshot')
      .update({
        ...(expired ? { payload: null, fetched_at: null, expires_at: null } : {}),
        error_count: (row?.error_count ?? 0) + 1,
        last_error: message,
        locked_at: null,
        updated_at: iso(Date.now()),
      })
      .eq('kind', kind);
    return { kind, status: 'failed', error: message };
  }
}

/** Consumes the one-time ticket that the database issued for this call. */
async function useTicket(db: Db, presented: string | null): Promise<boolean> {
  if (!presented || !/^[0-9a-f-]{36}$/.test(presented)) return false;
  const { data, error } = await db
    .from('weather_refresh_ticket')
    .update({ token: crypto.randomUUID(), created_at: iso(0) })
    .eq('token', presented)
    .gt('created_at', iso(Date.now() - TICKET_TTL_MS))
    .select('id');
  if (error) console.error(`ticket check failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const db = adminClient();
  if (!(await useTicket(db, req.headers.get('x-weather-refresh-token')))) {
    return json({ error: 'forbidden' }, 403);
  }

  const key = Deno.env.get('GOOGLE_WEATHER_API_KEY')?.trim();
  if (!key) {
    console.error('GOOGLE_WEATHER_API_KEY is not configured');
    return json({ error: 'weather_not_configured' }, 503);
  }

  const { data: daily } = await db
    .from('weather_snapshot')
    .select('expires_at')
    .eq('kind', 'daily')
    .maybeSingle();

  const results = [await refresh(db, 'hourly', key)];
  if (dailyIsDue(Date.now(), daily?.expires_at)) results.push(await refresh(db, 'daily', key));
  return json({ results });
});
