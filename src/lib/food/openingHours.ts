import type { Locale } from '@/i18n/locales/types';
import type { OpeningException, OpeningSchedule, TimeInterval, WeeklyOpening } from './types';

export const OSLO_TIME_ZONE = 'Europe/Oslo';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const WEEKDAY_NAMES = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'];
const INTL: Record<Locale, string> = { no: 'nb-NO', en: 'en-GB', de: 'de-DE', nl: 'nl-NL', da: 'da-DK', sv: 'sv-SE' };

export class OpeningHoursValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join(' '));
    this.name = 'OpeningHoursValidationError';
  }
}

export function isIsoDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** A real calendar date in a year an editor can mean (guards against half-typed years like 0002 or 0202). */
export function isEditorDate(value: string): boolean {
  if (!isIsoDate(value)) return false;
  const year = Number(value.slice(0, 4));
  return year >= 2000 && year <= 2099;
}

/** «24.12.2026», or a plain description when the date is not usable yet. */
export function exceptionLabel(exception: { startDate: string; endDate: string }): string {
  const fmt = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;
  if (!isEditorDate(exception.startDate)) return 'Datounntak uten gyldig dato';
  if (exception.endDate && exception.endDate !== exception.startDate && isEditorDate(exception.endDate)) {
    return `Datounntak ${fmt(exception.startDate)}–${fmt(exception.endDate)}`;
  }
  return `Datounntak ${fmt(exception.startDate)}`;
}

export function addDays(date: string, amount: number): string {
  if (!isIsoDate(date)) throw new Error('invalid_date');
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export function isoWeekday(date: string): number {
  if (!isIsoDate(date)) throw new Error('invalid_date');
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

const minutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const time = (value: number): string => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;

function validateIntervals(intervals: TimeInterval[], label: string, issues: string[]) {
  const ranges: Array<{ start: number; end: number }> = [];
  for (const interval of intervals) {
    if (!TIME.test(interval.open) || !TIME.test(interval.close)) {
      issues.push(`${label}: bruk gyldig klokkeslett i 24-timersformat.`);
      continue;
    }
    const start = minutes(interval.open);
    let end = minutes(interval.close);
    if (interval.closesNextDay) {
      if (end > start) issues.push(`${label}: «Stenger etter midnatt» skal bare brukes når stengetiden er tidligere enn eller lik åpningstiden.`);
      end += 1440;
    } else if (end <= start) {
      issues.push(`${label}: stengetiden må være senere enn åpningstiden, eller merkes «Stenger etter midnatt».`);
      continue;
    }
    if (ranges.some((range) => start < range.end && end > range.start)) {
      issues.push(`${label}: åpningstidene samme dag kan ikke overlappe.`);
    }
    ranges.push({ start, end });
  }
}

export function validateOpeningHours(schedule: OpeningSchedule): string[] {
  const issues: string[] = [];
  const seenWeekdays = new Set<number>();
  for (const day of schedule.weekly) {
    if (!Number.isInteger(day.weekday) || day.weekday < 1 || day.weekday > 7) issues.push('Ukedag må være mellom mandag og søndag.');
    if (seenWeekdays.has(day.weekday)) issues.push('Hver ukedag kan bare registreres én gang; legg flere åpningstider på samme dag.');
    seenWeekdays.add(day.weekday);
    if (day.closed && day.intervals.length) issues.push('En ukedag som er stengt hele dagen kan ikke ha åpningstider.');
    if (!day.closed && day.intervals.length === 0) issues.push(`${WEEKDAY_NAMES[day.weekday - 1] ?? 'Ukedag'}: legg inn minst én åpningstid, eller velg «Stengt hele dagen» eller «Ikke registrert».`);
    validateIntervals(day.intervals, WEEKDAY_NAMES[day.weekday - 1] ?? `Ukedag ${day.weekday}`, issues);
  }
  const singles = new Set<string>();
  const ranges: OpeningException[] = [];
  for (const exception of schedule.exceptions) {
    const label = exceptionLabel(exception);
    const datesValid = isEditorDate(exception.startDate) && isEditorDate(exception.endDate);
    if (!datesValid) issues.push(`${label}: velg fra- og til-dato (år mellom 2000 og 2099).`);
    if (datesValid && exception.endDate < exception.startDate) issues.push(`${label}: sluttdato kan ikke være før startdato.`);
    if (exception.closed && exception.intervals.length) issues.push(`${label}: en stengt dag eller periode kan ikke ha åpningstider.`);
    if (!exception.closed && exception.intervals.length === 0) issues.push(`${label}: legg inn minst én åpningstid, eller merk datoen som stengt.`);
    validateIntervals(exception.intervals, label, issues);
    if (exception.startDate === exception.endDate) {
      if (singles.has(exception.startDate)) issues.push(`${label}: det finnes allerede et enkeltstående unntak for datoen.`);
      singles.add(exception.startDate);
    } else ranges.push(exception);
  }
  for (let i = 0; i < ranges.length; i += 1) {
    for (let j = i + 1; j < ranges.length; j += 1) {
      if (ranges[i].startDate <= ranges[j].endDate && ranges[i].endDate >= ranges[j].startDate) {
        issues.push(`${exceptionLabel(ranges[i])} og ${exceptionLabel(ranges[j]).replace('Datounntak ', '')} overlapper.`);
      }
    }
  }
  return issues;
}

export function assertValidOpeningHours(schedule: OpeningSchedule): void {
  const issues = validateOpeningHours(schedule);
  if (issues.length) throw new OpeningHoursValidationError(issues);
}

function exceptionForDate(schedule: OpeningSchedule, date: string): OpeningException | undefined {
  const exact = schedule.exceptions.filter((item) => item.startDate === date && item.endDate === date);
  if (exact.length) return exact[0];
  return schedule.exceptions.find((item) => item.startDate !== item.endDate && item.startDate <= date && item.endDate >= date);
}

export interface ResolvedOpeningDay {
  date: string;
  closed: boolean;
  intervals: TimeInterval[];
  source: 'single-exception' | 'period-exception' | 'weekly' | 'unspecified';
  note?: string;
}

export function resolveOpeningDay(schedule: OpeningSchedule, date: string): ResolvedOpeningDay {
  if (!isIsoDate(date)) throw new Error('invalid_date');
  const exception = exceptionForDate(schedule, date);
  if (exception) return {
    date,
    closed: exception.closed,
    intervals: exception.intervals,
    source: exception.startDate === exception.endDate ? 'single-exception' : 'period-exception',
    note: exception.note || undefined,
  };
  const weekly: WeeklyOpening | undefined = schedule.weekly.find((day) => day.weekday === isoWeekday(date));
  if (weekly) return { date, closed: weekly.closed, intervals: weekly.intervals, source: 'weekly' };
  return { date, closed: false, intervals: [], source: 'unspecified' };
}

export interface LocalDateTime { date: string; time: string }

export function osloLocalDateTime(at: Date = new Date()): LocalDateTime {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: OSLO_TIME_ZONE,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/** A previous evening remains open after midnight even when the new calendar day is marked closed. */
export function isOpenAt(schedule: OpeningSchedule, at: LocalDateTime): boolean {
  if (!isIsoDate(at.date) || !TIME.test(at.time)) throw new Error('invalid_local_datetime');
  const now = minutes(at.time);
  const today = resolveOpeningDay(schedule, at.date);
  const openToday = !today.closed && today.intervals.some((interval) => {
    const start = minutes(interval.open);
    const end = minutes(interval.close) + (interval.closesNextDay ? 1440 : 0);
    return start <= now && now < end;
  });
  if (openToday) return true;
  const yesterday = resolveOpeningDay(schedule, addDays(at.date, -1));
  return !yesterday.closed && yesterday.intervals.some((interval) =>
    interval.closesNextDay && now < minutes(interval.close),
  );
}

export function formatOpeningInterval(locale: Locale, interval: TimeInterval): string {
  const marker: Record<Locale, string> = {
    no: 'neste dag', en: 'next day', de: 'am nächsten Tag', nl: 'volgende dag', da: 'næste dag', sv: 'nästa dag',
  };
  return `${interval.open}–${interval.close}${interval.closesNextDay ? ` (${marker[locale]})` : ''}`;
}

export function formatOpeningDay(locale: Locale, day: ResolvedOpeningDay): string {
  const closed: Record<Locale, string> = { no: 'Stengt', en: 'Closed', de: 'Geschlossen', nl: 'Gesloten', da: 'Lukket', sv: 'Stängt' };
  const unknown: Record<Locale, string> = { no: 'Ikke oppgitt', en: 'Not specified', de: 'Nicht angegeben', nl: 'Niet opgegeven', da: 'Ikke angivet', sv: 'Inte angivet' };
  if (day.source === 'unspecified') return unknown[locale];
  if (day.closed) return closed[locale];
  return day.intervals.map((interval) => formatOpeningInterval(locale, interval)).join(', ');
}

export function formatFoodPrice(locale: Locale, priceNok: number): string {
  return new Intl.NumberFormat(INTL[locale], { style: 'currency', currency: 'NOK', maximumFractionDigits: 0 }).format(priceNok);
}

/** Future exceptions are data, not build triggers: published pages calculate their date at view time. */
export function nextException(schedule: OpeningSchedule, fromDate: string): OpeningException | null {
  return [...schedule.exceptions]
    .filter((item) => item.endDate >= fromDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ?? null;
}
