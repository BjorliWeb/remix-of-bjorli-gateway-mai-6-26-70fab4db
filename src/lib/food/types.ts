import type { Locale } from '@/i18n/locales/types';

export const FOOD_LOCALES = ['no', 'en', 'de', 'nl', 'da', 'sv'] as const satisfies readonly Locale[];
export type TranslationStatus = 'approved' | 'updated' | 'needs_review' | 'missing';

export interface TimeInterval {
  id: string;
  open: string;
  close: string;
  /** Explicit editorial intent: the closing time belongs to the next Oslo day. */
  closesNextDay: boolean;
}

export interface WeeklyOpening {
  id: string;
  /** ISO weekday: Monday 1 through Sunday 7. */
  weekday: number;
  closed: boolean;
  intervals: TimeInterval[];
}

export interface OpeningException {
  id: string;
  startDate: string;
  endDate: string;
  closed: boolean;
  intervals: TimeInterval[];
  note: string;
}

export interface OpeningSchedule {
  weekly: WeeklyOpening[];
  exceptions: OpeningException[];
}

export interface FoodTranslation {
  name: string;
  shortDescription: string;
  description: string;
  practicalInfo: string;
  location: string;
  status: TranslationStatus;
}

export interface FoodImage {
  id: string;
  /** Built-in asset key, ordinary /path, or draft:<registered media UUID>. */
  source: string;
  alt: Record<Locale, string>;
  /** Editor chose to hide this image publicly; a hidden fixed-slot image never falls back to the original. */
  hidden?: boolean;
}

export interface MenuItemTranslation {
  name: string;
  description: string;
}

export interface FoodMenuItem {
  id: string;
  position: number;
  visible: boolean;
  /** Integer NOK, never translated and never stored as a formatted string. */
  priceNok: number;
  /** Controlled facts already present in the source content; never inferred from a PDF. */
  allergens: string[];
  translations: Record<Locale, MenuItemTranslation>;
}

export interface FoodMenuCategory {
  id: string;
  position: number;
  names: Record<Locale, string>;
}

export interface FoodVenueContent {
  slug: string;
  visible: boolean;
  translations: Record<Locale, FoodTranslation>;
  images: FoodImage[];
  /** Current source: existing /meny path or draft:<registered media UUID>. */
  menuPdf: string | null;
  menuPdfLanguages: Locale[];
  menu: FoodMenuItem[];
  categories: FoodMenuCategory[];
  opening: OpeningSchedule;
  /** Existing verified wording used only while no structured hours are supplied. */
  openingText: Record<Locale, string>;
  phoneDisplay: string;
  phoneHref: string;
}

export interface FoodSnapshot {
  schemaVersion: 1;
  revisionId: string;
  venues: FoodVenueContent[];
}

export interface FoodDraftRow {
  venue_id: string;
  content: FoodVenueContent;
  base_revision_id: string;
  version: number;
  updated_by: string;
  updated_at: string;
}

export interface FoodRevisionRow {
  id: string;
  content: FoodSnapshot;
  status: 'publishing' | 'published' | 'failed';
  kind: 'import' | 'publish' | 'rollback';
  venue_slug: string | null;
  source_revision_id: string | null;
  build_job_id: string;
  build_error: string | null;
  created_by: string | null;
  created_at: string;
  activated_at: string | null;
}

export interface FoodPublishStateRow {
  active_revision_id: string | null;
  pending_revision_id: string | null;
  build_job_id: string | null;
  status: 'draft' | 'publishing' | 'published' | 'failed';
  generation: number;
  last_published_at: string | null;
  last_error: string | null;
  updated_at: string;
}
