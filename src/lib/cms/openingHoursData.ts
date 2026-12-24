/**
 * Node-safe page data for /apningstider.
 *
 * Shared between the React page and the prerender script so the static
 * HTML contains the same title, sections and hour strings as the live page.
 * Season dates and times come from src/lib/openingHours/season.ts (single
 * source); wording from src/lib/openingHours/seasonView.ts.
 */
import type { Locale } from '@/i18n/locales/types';
import { translations } from '@/i18n/legacyTranslations';
import { buildSections, type Section } from '@/lib/openingHours/seasonView';
import { osloToday } from '@/lib/openingHours/season';
import { getPublishedFoodSnapshot } from '@/lib/food/published';
import { foodOpeningDisplay, type FoodOpeningDisplay } from '@/lib/food/views';
import { venueFromSnapshot } from '@/lib/food/content';
import type { FoodSnapshot } from '@/lib/food/types';

export interface OpeningHoursPageData {
  language: Locale;
  title: string;
  subtitle: string;
  statusNow: string;
  /** Planned ski-centre hours for the season, in display order. */
  sections: Section[];
  /** Other existing opening-hour lines (shop), unchanged. */
  hours: string[];
  /** All managed food rows come from the same immutable published revision. */
  fjellkafe: FoodOpeningDisplay & { subtitle?: string };
  foodVenues: FoodOpeningDisplay[];
  note: string;
}

export const getOpeningHoursData = (
  language: Locale,
  today: string = osloToday(),
  snapshot: FoodSnapshot = getPublishedFoodSnapshot(),
): OpeningHoursPageData => {
  const locale = language ?? 'no';
  const page = translations[locale]?.openingHoursPage ?? translations.no.openingHoursPage;
  const displays = snapshot.venues.filter((venue) => venue.visible).map((venue) => foodOpeningDisplay(venue, locale, today));
  return {
    language: locale,
    title: page.title,
    subtitle: page.subtitle,
    statusNow: page.statusNow,
    // Hide the completed early-season card from both React and prerendered HTML.
    sections: buildSections(locale, today).filter((section) => section.id !== 'early' || !section.past),
    // Ski-lift facts remain in season.ts and are outside the food editor.
    hours: [page.shop],
    fjellkafe: foodOpeningDisplay(venueFromSnapshot(snapshot, 'fjellkafe'), locale, today),
    foodVenues: displays.filter((item, index) => snapshot.venues.filter((venue) => venue.visible)[index].slug !== 'fjellkafe' && (item.rows.length > 0 || !!item.text)),
    note: page.note,
  };
};
