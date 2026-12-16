import type { OpeningException, OpeningSchedule } from './types';
import { addDays, isEditorDate, isIsoDate, isOpenAt, resolveOpeningDay, type LocalDateTime } from './openingHours';

const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
const clock = (value: string) => value.replace(':', '.');

export type VenueStatusKind = 'open' | 'opens_later' | 'closed_today' | 'unspecified';
export interface VenueStatus { kind: VenueStatusKind; text: string }

/**
 * Editor card status for one Oslo-local moment. Missing hours are never read as closed:
 * an unspecified day says so explicitly.
 */
export function venueStatusAt(schedule: OpeningSchedule, at: LocalDateTime): VenueStatus {
  const now = minutes(at.time);
  const yesterday = resolveOpeningDay(schedule, addDays(at.date, -1));
  const carry = !yesterday.closed && yesterday.intervals.find((i) => i.closesNextDay && now < minutes(i.close));
  if (carry) return { kind: 'open', text: `Åpent nå · stenger kl. ${clock(carry.close)}` };
  const today = resolveOpeningDay(schedule, at.date);
  if (today.source === 'unspecified') return { kind: 'unspecified', text: 'Åpningstid ikke registrert' };
  if (today.closed || today.intervals.length === 0) return { kind: 'closed_today', text: 'Stengt i dag' };
  if (isOpenAt(schedule, at)) {
    const current = today.intervals.find((i) => minutes(i.open) <= now && now < minutes(i.close) + (i.closesNextDay ? 1440 : 0));
    if (current) return { kind: 'open', text: `Åpent nå · stenger kl. ${clock(current.close)}${current.closesNextDay ? ' (natt til i morgen)' : ''}` };
  }
  const later = [...today.intervals].filter((i) => minutes(i.open) > now).sort((a, b) => a.open.localeCompare(b.open))[0];
  if (later) return { kind: 'opens_later', text: `Åpner kl. ${clock(later.open)}` };
  return { kind: 'closed_today', text: 'Stengt resten av dagen' };
}

/**
 * Upcoming (not yet ended) exceptions in date order, and ended ones newest first.
 * An exception being edited (keepId) or without a usable date always stays in
 * the upcoming list: a half-typed year (0002-12-24) must not hide the row.
 */
export function partitionExceptions(exceptions: OpeningException[], today: string, keepId?: string | null) {
  const sorted = [...exceptions].sort((a, b) => (a.startDate || '9999').localeCompare(b.startDate || '9999') || a.endDate.localeCompare(b.endDate));
  const ended = (item: OpeningException) => item.id !== keepId && isEditorDate(item.startDate) && isEditorDate(item.endDate) && item.endDate < today;
  return {
    upcoming: sorted.filter((item) => !ended(item)),
    expired: sorted.filter(ended).reverse(),
  };
}

/** Copies one exception's hours to each given date as separate single-day exceptions. */
export function copyExceptionToDates(source: OpeningException, dates: string[], newId: () => string): OpeningException[] {
  const unique = [...new Set(dates.filter(isIsoDate))].sort();
  return unique.map((date) => ({
    ...source, id: newId(), startDate: date, endDate: date,
    intervals: source.intervals.map((interval) => ({ ...interval, id: newId() })),
  }));
}

/** Every date from start to end inclusive; empty when the range is invalid or longer than a year. */
export function datesInRange(start: string, end: string): string[] {
  if (!isIsoDate(start) || !isIsoDate(end) || end < start) return [];
  const out: string[] = [];
  for (let day = start; day <= end && out.length <= 366; day = addDays(day, 1)) out.push(day);
  return out.length > 366 ? [] : out;
}
