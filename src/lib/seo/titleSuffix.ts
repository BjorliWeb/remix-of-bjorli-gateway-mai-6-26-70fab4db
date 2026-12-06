/**
 * Localized <title> suffixes for CMS detail pages whose own title is a bare
 * word ("Natur", "Vandring") or an untranslated event name ("Jibben Lever").
 * Without a suffix those titles are identical across languages.
 *
 * The suffix is only added when the title does not already name Bjorli and
 * the result stays within MAX_TITLE_LENGTH; otherwise the title is kept as is.
 */
import type { Language } from '@/lib/cms/types';

export const MAX_TITLE_LENGTH = 60;

const ACTIVITY_SUFFIX: Record<Language, string> = {
  no: 'aktiviteter på Bjorli',
  en: 'things to do in Bjorli',
  de: 'Aktivitäten in Bjorli',
  nl: 'activiteiten in Bjorli',
  da: 'oplevelser på Bjorli',
  sv: 'upplevelser på Bjorli',
};

const EVENT_SUFFIX: Record<Language, string> = {
  no: 'arrangement på Bjorli',
  en: 'event at Bjorli',
  de: 'Veranstaltung in Bjorli',
  nl: 'evenement in Bjorli',
  da: 'begivenhed på Bjorli',
  sv: 'evenemang på Bjorli',
};

const withSuffix = (title: string, suffix: string | undefined): string => {
  if (!suffix || /bjorli/i.test(title)) return title;
  const full = `${title} – ${suffix}`;
  return full.length <= MAX_TITLE_LENGTH ? full : title;
};

export const activitySeoTitle = (lang: Language, title: string): string =>
  withSuffix(title, ACTIVITY_SUFFIX[lang]);

export const eventSeoTitle = (lang: Language, title: string): string =>
  withSuffix(title, EVENT_SUFFIX[lang]);
