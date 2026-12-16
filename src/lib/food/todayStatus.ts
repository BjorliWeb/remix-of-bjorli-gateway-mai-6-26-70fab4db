import type { Locale } from '@/i18n/locales/types';
import { localizedVenue } from './content';
import { addDays, formatOpeningDay, isOpenAt, resolveOpeningDay, type LocalDateTime } from './openingHours';
import type { OpeningSchedule } from './types';
import type { FoodSnapshot } from './types';

export const FOOD_TODAY_LABEL: Record<Locale, string> = {
  no: 'Mat og drikke i dag',
  en: 'Food and drink today',
  de: 'Essen und Trinken heute',
  nl: 'Eten en drinken vandaag',
  da: 'Mad og drikke i dag',
  sv: 'Mat och dryck i dag',
};

export interface FoodTodayEntry { slug: string; name: string; hours: string }

/**
 * Today's hours for the homepage, one entry per visible venue in editor order.
 * Venues without registered hours for the date are left out, so missing hours
 * are never shown as closed. A confirmed closed day shows the localized «Stengt».
 */
export function foodToday(snapshot: FoodSnapshot, locale: Locale, date: string): FoodTodayEntry[] {
  return snapshot.venues
    .filter((venue) => venue.visible)
    .map((venue) => ({ venue, day: resolveOpeningDay(venue.opening, date) }))
    .filter(({ day }) => day.source !== 'unspecified')
    .map(({ venue, day }) => ({
      slug: venue.slug,
      name: localizedVenue(venue, locale).name || venue.translations.no.name,
      hours: formatOpeningDay(locale, day),
    }));
}

export type FoodNowState = 'open' | 'opens' | 'closed_rest' | 'closed_day';
export interface FoodNowEntry extends FoodTodayEntry { state: FoodNowState; stateText: string; nextText?: string }

const NOW_TEXT: Record<Locale, { open: string; opens: (time: string) => string; closedRest: string; closedDay: string }> = {
  no: { open: 'Åpent nå', opens: (t) => `Åpner kl. ${t}`, closedRest: 'Stengt for i dag', closedDay: 'Stengt i dag' },
  en: { open: 'Open now', opens: (t) => `Opens at ${t}`, closedRest: 'Closed for today', closedDay: 'Closed today' },
  de: { open: 'Jetzt geöffnet', opens: (t) => `Öffnet um ${t} Uhr`, closedRest: 'Für heute geschlossen', closedDay: 'Heute geschlossen' },
  nl: { open: 'Nu open', opens: (t) => `Opent om ${t}`, closedRest: 'Gesloten voor vandaag', closedDay: 'Vandaag gesloten' },
  da: { open: 'Åbent nu', opens: (t) => `Åbner kl. ${t}`, closedRest: 'Lukket for i dag', closedDay: 'Lukket i dag' },
  sv: { open: 'Öppet nu', opens: (t) => `Öppnar kl. ${t}`, closedRest: 'Stängt för i dag', closedDay: 'Stängt i dag' },
};

const INTL: Record<Locale, string> = { no: 'nb-NO', en: 'en-GB', de: 'de-DE', nl: 'nl-NL', da: 'da-DK', sv: 'sv-SE' };

const NEXT_TEXT: Record<Locale, { tomorrow: (t: string) => string; day: (d: string, t: string) => string; date: (d: string, t: string) => string }> = {
  no: { tomorrow: (t) => `Åpner i morgen kl. ${t}`, day: (d, t) => `Åpner ${d} kl. ${t}`, date: (d, t) => `Åpner ${d} kl. ${t}` },
  en: { tomorrow: (t) => `Opens tomorrow at ${t}`, day: (d, t) => `Opens ${d} at ${t}`, date: (d, t) => `Opens ${d} at ${t}` },
  de: { tomorrow: (t) => `Öffnet morgen um ${t} Uhr`, day: (d, t) => `Öffnet am ${d} um ${t} Uhr`, date: (d, t) => `Öffnet am ${d} um ${t} Uhr` },
  nl: { tomorrow: (t) => `Opent morgen om ${t}`, day: (d, t) => `Opent ${d} om ${t}`, date: (d, t) => `Opent ${d} om ${t}` },
  da: { tomorrow: (t) => `Åbner i morgen kl. ${t}`, day: (d, t) => `Åbner ${d} kl. ${t}`, date: (d, t) => `Åbner ${d} kl. ${t}` },
  sv: { tomorrow: (t) => `Öppnar i morgon kl. ${t}`, day: (d, t) => `Öppnar ${d} kl. ${t}`, date: (d, t) => `Öppnar ${d} kl. ${t}` },
};

const NEXT_WINDOW_DAYS = 14;

/**
 * When a venue opens again after today, looking at most two weeks ahead.
 * Only confirmed facts count: every day in between must be registered as
 * closed. A day without registered hours is unknown, so the search stops
 * there and nothing is promised.
 */
export function nextOpening(schedule: OpeningSchedule, locale: Locale, today: string): string | undefined {
  const text = NEXT_TEXT[locale];
  for (let offset = 1; offset <= NEXT_WINDOW_DAYS; offset += 1) {
    const date = addDays(today, offset);
    const day = resolveOpeningDay(schedule, date);
    if (day.source === 'unspecified') return undefined;
    if (day.closed || day.intervals.length === 0) continue;
    const time = [...day.intervals].map((interval) => interval.open).sort()[0];
    const at = new Date(`${date}T12:00:00Z`);
    if (offset === 1) return text.tomorrow(time);
    if (offset < 7) {
      return text.day(new Intl.DateTimeFormat(INTL[locale], { weekday: 'long', timeZone: 'UTC' }).format(at), time);
    }
    return text.date(new Intl.DateTimeFormat(INTL[locale], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(at), time);
  }
  return undefined;
}

/** Today's entries plus a live state for this Oslo-local moment (open now, opens later, closed). */
export function foodNow(snapshot: FoodSnapshot, locale: Locale, at: LocalDateTime): FoodNowEntry[] {
  const text = NOW_TEXT[locale];
  const today = foodToday(snapshot, locale, at.date);
  return today.map((entry) => {
    const venue = snapshot.venues.find((item) => item.slug === entry.slug)!;
    const day = resolveOpeningDay(venue.opening, at.date);
    if (isOpenAt(venue.opening, at)) return { ...entry, state: 'open', stateText: text.open };
    if (day.closed || day.intervals.length === 0) {
      return { ...entry, state: 'closed_day', stateText: text.closedDay, nextText: nextOpening(venue.opening, locale, at.date) };
    }
    const later = day.intervals.map((interval) => interval.open).filter((open) => open > at.time).sort()[0];
    return later
      ? { ...entry, state: 'opens', stateText: text.opens(later) }
      : { ...entry, state: 'closed_rest', stateText: text.closedRest, nextText: nextOpening(venue.opening, locale, at.date) };
  });
}
