import type { Locale } from '@/i18n/locales/types';
import { localizedVenue } from './content';
import { addDays, formatOpeningDay, resolveOpeningDay } from './openingHours';
import type { FoodSnapshot } from './types';

/**
 * Side-by-side opening hours for several venues (Mat og drikke): one row per
 * run of consecutive dates on which every venue keeps the same hours.
 * Missing hours read «Ikke oppgitt», never «Stengt»; runs where no venue has
 * registered hours are left out.
 */
export type HoursCellState = 'open' | 'closed' | 'unknown';
export interface HoursTableColumn { slug: string; name: string }
export interface HoursTableRow { start: string; end: string; label: string; today: boolean; cells: { text: string; state: HoursCellState }[] }
export interface HoursTable { columns: HoursTableColumn[]; rows: HoursTableRow[] }

/** Heading above the table (owner request 18.12.2026). */
export const OPENING_HOURS_HEADING: Record<Locale, string> = {
  no: 'Åpningstider', en: 'Opening hours', de: 'Öffnungszeiten', nl: 'Openingstijden', da: 'Åbningstider', sv: 'Öppettider',
};

const INTL: Record<Locale, string> = { no: 'nb-NO', en: 'en-GB', de: 'de-DE', nl: 'nl-NL', da: 'da-DK', sv: 'sv-SE' };
const at = (date: string) => new Date(`${date}T12:00:00Z`);
const strip = (value: string) => value.replace(/\.$/, '');

/** «24. des» / «24 Dec». */
export function shortDate(locale: Locale, date: string): string {
  const parts = new Intl.DateTimeFormat(INTL[locale], { day: 'numeric', month: 'short', timeZone: 'UTC' }).formatToParts(at(date));
  return strip(parts.map((part) => (part.type === 'month' ? strip(part.value) : part.value)).join(''));
}

/** «18.–20. des», «31. des–2. jan», or a single «24. des». */
export function shortRange(locale: Locale, start: string, end: string): string {
  if (start === end) return shortDate(locale, start);
  if (start.slice(0, 7) === end.slice(0, 7)) {
    const day = new Intl.DateTimeFormat(INTL[locale], { day: 'numeric', timeZone: 'UTC' }).format(at(start));
    return `${day}–${shortDate(locale, end)}`;
  }
  return `${shortDate(locale, start)}–${shortDate(locale, end)}`;
}

export function foodHoursTable(
  snapshot: FoodSnapshot,
  locale: Locale,
  today: string,
  slugs: readonly string[] = ['fjellkafe', 'loftet', 'heiskroa'],
  { minDays = 14, maxDays = 45 }: { minDays?: number; maxDays?: number } = {},
): HoursTable {
  const venues = slugs.map((slug) => snapshot.venues.find((venue) => venue.slug === slug)).filter((venue) => venue?.visible) as FoodSnapshot['venues'];
  // Show at least two weeks, and the whole of any registered period that has started or is coming up.
  const primaryVenues = venues.filter((venue) => venue.slug !== 'heiskroa');
  const pairedHeiskroa = slugs.includes('fjellkafe') && slugs.includes('heiskroa');
  const dateVenues = pairedHeiskroa ? primaryVenues : venues;
  const lastException = dateVenues.flatMap((venue) => venue.opening.exceptions.map((item) => item.endDate)).filter((end) => end >= today).sort().pop();
  let last = addDays(today, minDays - 1);
  if (lastException && lastException > last) last = lastException;
  const cap = addDays(today, maxDays - 1);
  if (last > cap) last = cap;

  const dates: string[] = [];
  for (let date = today; date <= last; date = addDays(date, 1)) dates.push(date);
  const cellsFor = (date: string) => venues.map((venue) => {
    const day = resolveOpeningDay(venue.opening, date);
    const state: HoursCellState = day.source === 'unspecified' ? 'unknown' : day.closed || !day.intervals.length ? 'closed' : 'open';
    return { text: formatOpeningDay(locale, day), state };
  });
  const perDate = dates.map((date) => ({ date, cells: cellsFor(date) }));
  const kafeIndex = venues.findIndex((venue) => venue.slug === 'fjellkafe');
  const heiskroaIndex = venues.findIndex((venue) => venue.slug === 'heiskroa');
  // Add the warming room to the existing table only if its registered dates
  // overlap Fjellkafe's registered schedule. Do not extend the main table
  // with dates that only Heiskroa has registered.
  const matchingDates = pairedHeiskroa ? perDate.filter((item) => item.cells.some((cell, index) => index !== heiskroaIndex && cell.state !== 'unknown')) : perDate;
  // Only venues with at least one registered day in the window get a column.
  const keep = venues.map((_, index) => matchingDates.some((item) => item.cells[index].state !== 'unknown' && (!pairedHeiskroa || index !== heiskroaIndex || (kafeIndex >= 0 && item.cells[kafeIndex].state !== 'unknown'))));
  const columns = venues.filter((_, index) => keep[index]).map((venue) => ({ slug: venue.slug, name: localizedVenue(venue, locale).name || venue.translations.no.name }));
  if (!columns.length) return { columns, rows: [] };

  const rows: HoursTableRow[] = [];
  for (const item of matchingDates) {
    const cells = item.cells.filter((_, index) => keep[index]);
    const previous = rows[rows.length - 1];
    if (previous && previous.end === addDays(item.date, -1) && JSON.stringify(previous.cells) === JSON.stringify(cells)) {
      previous.end = item.date;
    } else {
      rows.push({ start: item.date, end: item.date, label: '', today: false, cells });
    }
  }
  return {
    columns,
    rows: rows
      .filter((row) => row.cells.some((cell) => cell.state !== 'unknown'))
      .map((row) => ({ ...row, label: shortRange(locale, row.start, row.end), today: row.start <= today && today <= row.end })),
  };
}
