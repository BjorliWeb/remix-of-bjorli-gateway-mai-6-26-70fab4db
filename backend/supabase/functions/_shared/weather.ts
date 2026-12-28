// Pure weather logic shared by the functions and the unit tests. No Deno APIs.

export type Num = number | null;
export type Rec = Record<string, unknown>;

const num = (v: unknown): Num => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export const obj = (v: unknown): Rec => (v && typeof v === 'object' ? (v as Rec) : {});

function toMetersPerSecond(value: unknown, unit: unknown): Num {
  const n = num(value);
  if (n === null) return null;
  const u = typeof unit === 'string' ? unit.toUpperCase() : '';
  if (u === 'METERS_PER_SECOND') return n;
  if (u === 'KILOMETERS_PER_HOUR' || u === '') return n / 3.6;
  if (u === 'MILES_PER_HOUR') return n * 0.44704;
  return null;
}

function toMillimeters(value: unknown, unit: unknown): Num {
  const n = num(value);
  if (n === null) return null;
  const u = typeof unit === 'string' ? unit.toUpperCase() : '';
  if (u === 'MILLIMETERS' || u === '') return n;
  if (u === 'INCHES') return n * 25.4;
  return null;
}

function mapWind(w: unknown) {
  const wind = obj(w);
  const speed = obj(wind.speed);
  const gust = obj(wind.gust);
  const direction = obj(wind.direction);
  return {
    speedMs: toMetersPerSecond(speed.value, speed.unit),
    gustMs: toMetersPerSecond(gust.value, gust.unit),
    // 0 degrees is valid (northerly) — never a truthiness check.
    windDirectionDegrees: num(direction.degrees),
    windDirectionCardinal:
      typeof direction.cardinal === 'string' && direction.cardinal.length > 0
        ? direction.cardinal
        : null,
  };
}

function mapPrecip(p: unknown) {
  const precip = obj(p);
  const qpf = obj(precip.qpf);
  const probability = obj(precip.probability);
  return {
    precipitationMm: toMillimeters(qpf.quantity, qpf.unit),
    precipitationProbability: num(probability.percent),
  };
}

function mapCondition(c: unknown) {
  const cond = obj(c);
  const desc = obj(cond.description);
  return {
    condition: typeof desc.text === 'string' && desc.text.length > 0 ? desc.text : null,
    conditionType: typeof cond.type === 'string' && cond.type.length > 0 ? cond.type : null,
    conditionIconBaseUri:
      typeof cond.iconBaseUri === 'string' && cond.iconBaseUri.length > 0
        ? cond.iconBaseUri
        : null,
  };
}

export function mapHour(h: unknown) {
  const hour = obj(h);
  const interval = obj(hour.interval);
  const temp = obj(hour.temperature);
  return {
    startTime: typeof interval.startTime === 'string' ? interval.startTime : null,
    temperatureC: num(temp.degrees),
    ...mapWind(hour.wind),
    ...mapPrecip(hour.precipitation),
    ...mapCondition(hour.weatherCondition),
    isDaytime: typeof hour.isDaytime === 'boolean' ? hour.isDaytime : null,
  };
}

export function mapDay(d: unknown) {
  const day = obj(d);
  const interval = obj(day.interval);
  const dd = obj(day.displayDate);
  const daytime = obj(day.daytimeForecast);
  const maxT = obj(day.maxTemperature);
  const minT = obj(day.minTemperature);
  const y = num(dd.year);
  const m = num(dd.month);
  const dnum = num(dd.day);
  return {
    date:
      y !== null && m !== null && dnum !== null
        ? `${y}-${String(m).padStart(2, '0')}-${String(dnum).padStart(2, '0')}`
        : null,
    startTime: typeof interval.startTime === 'string' ? interval.startTime : null,
    maxTemperatureC: num(maxT.degrees),
    minTemperatureC: num(minT.degrees),
    ...mapWind(daytime.wind),
    ...mapPrecip(daytime.precipitation),
    ...mapCondition(daytime.weatherCondition),
    isDaytime: typeof daytime.isDaytime === 'boolean' ? daytime.isDaytime : true,
  };
}

/** Oslo local hour (0-23), DST-correct. */
export function osloHour(at: Date): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: 'Europe/Oslo',
    }).format(at),
  );
}

const DAILY_HOURS = [7, 12, 19];

/** Daily data is due at 07, 12 and 19 Oslo time, or at once when it is missing or expired. */
export function dailyIsDue(now: number, expiresAt: string | null | undefined): boolean {
  const expired = !expiresAt || new Date(expiresAt).getTime() <= now;
  return expired || DAILY_HOURS.includes(osloHour(new Date(now)));
}
