import { z } from 'zod';
import type { Locale } from '@/i18n/locales/types';
import type { FoodSnapshot, FoodVenueContent } from './types';
import { FOOD_LOCALES } from './types';
import { validateOpeningHours } from './openingHours';

const localeRecord = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ no: value, en: value, de: value, nl: value, da: value, sv: value });
const intervalSchema = z.object({ id: z.string().min(1), open: z.string(), close: z.string(), closesNextDay: z.boolean() });
const scheduleSchema = z.object({
  weekly: z.array(z.object({ id: z.string().min(1), weekday: z.number().int(), closed: z.boolean(), intervals: z.array(intervalSchema) })),
  exceptions: z.array(z.object({ id: z.string().min(1), startDate: z.string(), endDate: z.string(), closed: z.boolean(), intervals: z.array(intervalSchema), note: z.string().max(500) })),
});
const translationSchema = z.object({
  name: z.string().min(1).max(160), shortDescription: z.string().max(2000), description: z.string().max(12000),
  practicalInfo: z.string().max(12000), location: z.string().max(1000),
  status: z.enum(['approved', 'updated', 'needs_review', 'missing']),
});
const venueSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/), visible: z.boolean(), translations: localeRecord(translationSchema),
  images: z.array(z.object({ id: z.string().min(1), source: z.string().min(1), alt: localeRecord(z.string().max(500)), hidden: z.boolean().optional() })),
  menuPdf: z.string().nullable(), menuPdfLanguages: z.array(z.enum(FOOD_LOCALES)),
  menu: z.array(z.object({
    id: z.string().min(1), position: z.number().int().nonnegative(), visible: z.boolean(),
    priceNok: z.number().int().nonnegative().max(1_000_000), allergens: z.array(z.string().max(80)),
    translations: localeRecord(z.object({ name: z.string().max(200), description: z.string().max(2000) })),
  })),
  categories: z.array(z.object({ id: z.string().min(1), position: z.number().int().nonnegative(), names: localeRecord(z.string().max(200)) })),
  opening: scheduleSchema, openingText: localeRecord(z.string().max(3000)),
  phoneDisplay: z.string().max(80), phoneHref: z.string().max(100),
});
const snapshotSchema = z.object({ schemaVersion: z.literal(1), revisionId: z.string().uuid(), venues: z.array(venueSchema).min(1) });

/** No fallback: a missing/invalid published snapshot aborts the build. */
export function parseFoodSnapshot(value: unknown): FoodSnapshot {
  const parsed = snapshotSchema.safeParse(value);
  if (!parsed.success) throw new Error(`Ugyldig publisert matrevisjon: ${parsed.error.issues[0]?.message ?? 'ukjent feil'}`);
  const snapshot = parsed.data as FoodSnapshot;
  const slugs = new Set<string>();
  for (const venue of snapshot.venues) {
    if (slugs.has(venue.slug)) throw new Error('Duplisert serveringssted i matrevisjonen.');
    slugs.add(venue.slug);
    const issues = validateOpeningHours(venue.opening);
    if (issues.length) throw new Error(`Ugyldige åpningstider for ${venue.slug}: ${issues.join(' ')}`);
    const positions = new Set<number>();
    for (const item of venue.menu) {
      if (positions.has(item.position)) throw new Error(`Duplisert menyplass for ${venue.slug}.`);
      positions.add(item.position);
    }
  }
  return snapshot;
}

export function venueFromSnapshot(snapshot: FoodSnapshot, slug: string): FoodVenueContent {
  const venue = snapshot.venues.find((item) => item.slug === slug);
  if (!venue) throw new Error(`Mangler serveringssted: ${slug}`);
  return venue;
}

/** Mirror the server's review rule in the editor so later media saves cannot reset it. */
/**
 * JSON with object keys sorted at every level. Drafts come back from the
 * database in jsonb key order, published content in schema order; plain
 * JSON.stringify would call identical content «changed».
 */
export function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => (
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : item
  ));
}

/** Same content regardless of key order. */
export function sameContent(a: unknown, b: unknown): boolean {
  return stableJson(a) === stableJson(b);
}

export function markFoodTranslationsForReview(previous: FoodVenueContent, current: FoodVenueContent): FoodVenueContent {
  const menuSource = (venue: FoodVenueContent) => venue.menu.map((item) => ({ id: item.id, text: item.translations.no }));
  const changed = !sameContent(previous.translations.no, current.translations.no)
    || !sameContent(menuSource(previous), menuSource(current));
  if (!changed) return current;
  const next = JSON.parse(JSON.stringify(current)) as FoodVenueContent;
  for (const locale of FOOD_LOCALES.filter((item) => item !== 'no')) {
    next.translations[locale].status = previous.translations[locale]?.name ? 'needs_review' : 'missing';
  }
  return next;
}

export function localizedVenue(venue: FoodVenueContent, locale: Locale) {
  const translated = venue.translations[locale] ?? venue.translations.no;
  // Public-facing venue name; keep the editor and immutable food revision unchanged.
  return venue.slug === 'heiskroa' ? { ...translated, name: 'Heiskroa Varmestue' } : translated;
}

/** Published static files are same-origin and versioned; draft files never use this resolver. */
export function publicFoodSource(source: string): string {
  if (source.startsWith('food-public:')) return `/generated/food/${source.slice('food-public:'.length)}`;
  return source;
}
