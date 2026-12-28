import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  dailyIsDue,
  mapDay,
  mapHour,
  osloHour,
} from '../../../backend/supabase/functions/_shared/weather';
import { adminKey } from '../../../backend/supabase/functions/_shared/adminKey';
import { backendHost, functionUrl } from './config';
import { fetchBjorliForecast } from '@/lib/integrations/googleWeather';

const NOW = Date.parse('2026-12-28T09:20:00Z'); // 10:20 in Oslo
const later = new Date(NOW + 60_000).toISOString();
const earlier = new Date(NOW - 60_000).toISOString();

describe('daily refresh schedule', () => {
  it('uses Oslo time in both winter and summer', () => {
    expect(osloHour(new Date('2026-12-28T06:00:00Z'))).toBe(7);
    expect(osloHour(new Date('2026-07-01T05:00:00Z'))).toBe(7);
    expect(osloHour(new Date('2026-12-28T23:30:00Z'))).toBe(0);
  });

  it('runs at 07, 12 and 19, and not in between while data is valid', () => {
    expect(dailyIsDue(NOW, later)).toBe(false);
    for (const utc of ['06', '11', '18']) {
      const at = Date.parse(`2026-12-28T${utc}:10:00Z`);
      expect(dailyIsDue(at, new Date(at + 60_000).toISOString())).toBe(true);
    }
  });

  it('recovers right away when the daily forecast is missing or expired', () => {
    expect(dailyIsDue(NOW, null)).toBe(true);
    expect(dailyIsDue(NOW, earlier)).toBe(true);
  });
});

describe('Google response mapping', () => {
  it('converts units and keeps 0 as a real value', () => {
    const hour = mapHour({
      interval: { startTime: '2026-12-28T10:00:00Z' },
      temperature: { degrees: 0 },
      wind: {
        speed: { value: 36, unit: 'KILOMETERS_PER_HOUR' },
        gust: { value: 72, unit: 'KILOMETERS_PER_HOUR' },
        direction: { degrees: 0, cardinal: 'NORTH' },
      },
      precipitation: { qpf: { quantity: 0, unit: 'MILLIMETERS' }, probability: { percent: 5 } },
      weatherCondition: { type: 'SNOW', description: { text: 'Snow' } },
      isDaytime: true,
    });
    expect(hour).toMatchObject({
      startTime: '2026-12-28T10:00:00Z',
      temperatureC: 0,
      speedMs: 10,
      gustMs: 20,
      windDirectionDegrees: 0,
      precipitationMm: 0,
      precipitationProbability: 5,
      conditionType: 'SNOW',
    });
  });

  it('returns null, never 0, for missing values', () => {
    expect(mapHour({})).toMatchObject({ temperatureC: null, speedMs: null, precipitationMm: null });
    expect(mapDay({})).toMatchObject({ date: null, maxTemperatureC: null, minTemperatureC: null });
  });

  it('builds the day from displayDate and the daytime forecast', () => {
    expect(
      mapDay({
        displayDate: { year: 2026, month: 1, day: 3 },
        maxTemperature: { degrees: -2 },
        minTemperature: { degrees: -11 },
        daytimeForecast: { weatherCondition: { type: 'CLEAR' } },
      }),
    ).toMatchObject({ date: '2026-01-03', maxTemperatureC: -2, minTemperatureC: -11, conditionType: 'CLEAR' });
  });
});

describe('server key', () => {
  it('prefers the new secret key and falls back to the legacy one', () => {
    const env = (values: Record<string, string>) => (name: string) => values[name];
    expect(adminKey(env({ SUPABASE_SECRET_KEYS: '{"default":"new"}', SUPABASE_SERVICE_ROLE_KEY: 'old' }))).toBe('new');
    expect(adminKey(env({ SUPABASE_SERVICE_ROLE_KEY: 'old' }))).toBe('old');
    expect(() => adminKey(env({}))).toThrow('SUPABASE_SECRET_KEYS');
  });
});

describe('site -> own backend', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('builds function URLs from one project reference', () => {
    expect(backendHost('abc')).toBe('abc.supabase.co');
    expect(functionUrl('get-weather', 'abc')).toBe('https://abc.supabase.co/functions/v1/get-weather');
    expect(() => functionUrl('get-weather', '')).toThrow('BACKEND_PROJECT_REF');
  });

  it('treats an HTTP error as a failed forecast', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 502 })));
    await expect(fetchBjorliForecast('https://example.test/get-weather')).rejects.toThrow('502');
  });

  it('reads the forecast without sending credentials', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ hours: [{ startTime: later }], days: [], hourlyFetchedAt: earlier, stale: true })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const forecast = await fetchBjorliForecast('https://example.test/get-weather');
    expect(fetchMock).toHaveBeenCalledWith('https://example.test/get-weather');
    expect(forecast).toMatchObject({ hourlyFetchedAt: earlier, dailyFetchedAt: null, stale: true });
    expect(forecast.hours).toHaveLength(1);
  });
});
