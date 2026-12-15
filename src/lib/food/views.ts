import type { Locale } from '@/i18n/locales/types';
import { FJELLKAFE_COPY, type FjellkafeCopy } from '@/lib/fjellkafe/fjellkafeCopy';
import type { FoodImage, FoodSnapshot, FoodVenueContent } from './types';
import { localizedVenue, publicFoodSource, venueFromSnapshot } from './content';
import { formatOpeningDay, resolveOpeningDay, type ResolvedOpeningDay } from './openingHours';
import type { Row } from '@/lib/openingHours/seasonView';

export function foodImage(venue: FoodVenueContent, id: string): FoodImage | undefined {
  return venue.images.find((image) => image.id === id);
}

/** Fixed-slot images the editor hid are not rendered at all (no empty frame, no fallback). */
export function foodImageHidden(venue: FoodVenueContent, id: string): boolean {
  return foodImage(venue, id)?.hidden === true;
}

export function foodImageAlt(venue: FoodVenueContent, id: string, locale: Locale, fallback = ''): string {
  const image = foodImage(venue, id);
  return image?.alt[locale] || image?.alt.no || fallback;
}

export function foodImageSource(venue: FoodVenueContent, id: string, builtIn: string): string {
  const source = foodImage(venue, id)?.source;
  if (!source || source === `builtin:${id}`) return builtIn;
  if (source.startsWith('draft:')) return builtIn;
  return publicFoodSource(source);
}

export function foodImageSrcSet(venue: FoodVenueContent, id: string, small: string, full: string, fullWidth: number): string | undefined {
  const source = foodImage(venue, id)?.source;
  return !source || source === `builtin:${id}` ? `${small} 800w, ${full} ${fullWidth}w` : undefined;
}

/** Static UI labels remain in the design system; every managed fact comes from the snapshot. */
export function fjellkafeView(snapshot: FoodSnapshot, locale: Locale): FjellkafeCopy {
  const venue = venueFromSnapshot(snapshot, 'fjellkafe');
  const translated = localizedVenue(venue, locale);
  const base = FJELLKAFE_COPY[locale];
  return {
    ...base,
    heading: translated.name,
    lede: translated.shortDescription,
    body: translated.description,
    glutenNote: translated.practicalInfo,
    alt: {
      ...base.alt,
      slopes: foodImageAlt(venue, 'slopes', locale, base.alt.slopes),
      pizza: foodImageAlt(venue, 'pizza', locale, base.alt.pizza),
      guest: foodImageAlt(venue, 'guest', locale, base.alt.guest),
      dining: foodImageAlt(venue, 'dining', locale, base.alt.dining),
      lounge: foodImageAlt(venue, 'lounge', locale, base.alt.lounge),
      cafe: foodImageAlt(venue, 'cafe', locale, base.alt.cafe),
      menu: foodImageAlt(venue, 'menu', locale, base.alt.menu),
    },
    pizzas: [...venue.menu].filter((item) => item.visible).sort((a, b) => a.position - b.position).map((item) => ({
      name: item.translations[locale]?.name || item.translations.no.name,
      price: item.priceNok,
      toppings: item.translations[locale]?.description || item.translations.no.description,
    })),
  };
}

const dateLabel = (locale: Locale, date: string): string => new Intl.DateTimeFormat(
  { no: 'nb-NO', en: 'en-GB', de: 'de-DE', nl: 'nl-NL', da: 'da-DK', sv: 'sv-SE' }[locale],
  { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' },
).format(new Date(`${date}T12:00:00Z`));

export interface FoodOpeningDisplay { title: string; rows: Row[]; text?: string; schedule: FoodVenueContent['opening'] }

const INTL_LOCALE: Record<Locale, string> = { no: 'nb-NO', en: 'en-GB', de: 'de-DE', nl: 'nl-NL', da: 'da-DK', sv: 'sv-SE' };

/** Weekday name for ISO weekday 1 (Monday) … 7 (Sunday), capitalised. 2024-01-01 was a Monday. */
export function weekdayLabel(locale: Locale, weekday: number): string {
  const name = new Intl.DateTimeFormat(INTL_LOCALE[locale], { weekday: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, 0, weekday, 12)));
  return name.charAt(0).toLocaleUpperCase(INTL_LOCALE[locale]) + name.slice(1);
}

export function foodOpeningDisplay(venue: FoodVenueContent, locale: Locale, today: string): FoodOpeningDisplay {
  // Fixed weekly hours first (Monday → Sunday). Days that are not registered are left out,
  // so a missing day is never presented as closed.
  const weekly: Row[] = [...venue.opening.weekly]
    .sort((a, b) => a.weekday - b.weekday)
    .map((day) => ({
      label: weekdayLabel(locale, day.weekday),
      text: formatOpeningDay(locale, { date: today, closed: day.closed, intervals: day.intervals, source: 'weekly' }),
    }));
  // Every current and future dated exception is in first HTML, so a future date needs no rebuild.
  // Exceptions that have ended are hidden; the hydrated view recomputes this on the visitor's date.
  const exceptions: Row[] = [...venue.opening.exceptions]
    .filter((item) => item.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((item) => {
      const day: ResolvedOpeningDay = {
        date: item.startDate, closed: item.closed, intervals: item.intervals,
        source: item.startDate === item.endDate ? 'single-exception' : 'period-exception', note: item.note,
      };
      const label = item.startDate === item.endDate ? dateLabel(locale, item.startDate) : `${dateLabel(locale, item.startDate)} – ${dateLabel(locale, item.endDate)}`;
      return { label, text: formatOpeningDay(locale, day), highlight: true };
    });
  return { title: localizedVenue(venue, locale).name, rows: [...weekly, ...exceptions], text: venue.openingText[locale] || undefined, schedule: venue.opening };
}

export function openingAtPreviewDate(venue: FoodVenueContent, locale: Locale, date: string): string {
  return formatOpeningDay(locale, resolveOpeningDay(venue.opening, date));
}
