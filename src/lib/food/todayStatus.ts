import type { Locale } from '@/i18n/locales/types';
import { localizedVenue } from './content';
import { formatOpeningDay, resolveOpeningDay } from './openingHours';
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
