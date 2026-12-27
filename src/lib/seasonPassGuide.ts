/**
 * Lift pass purchase guide (heiskort). Node-safe content + activation.
 *
 * Visibility requires ALL of: Norwegian locale, GUIDE_ENABLED === true and
 * every step passing validation. Content alone never activates the guide.
 */
import type { Locale } from '@/i18n/locales/types';

/**
 * Guide video + poster, served as static files from public/video so the URL
 * is stable and works on Cloudflare Pages. (The former Lovable asset pointers
 * resolved to /__l5e/assets-v1/..., a route that exists only in Lovable's
 * hosting — on bjorli.no it returned the HTML 404 page.) Updated with the
 * approved 27.12.2026 vertical NBSS guide and optimized original cover; keep
 * files under Cloudflare Pages' 25 MiB per-file limit.
 */
export const GUIDE_VIDEO_SRC = '/video/bjorli-heiskort-guide-2026-27.mp4';
export const GUIDE_VIDEO_POSTER = '/video/bjorli-heiskort-guide-2026-27-poster.jpg';

/** Explicit activation flag. Keep false until content is delivered and approved. */
export const GUIDE_ENABLED = true;

/**
 * Buy button target: the site's general lift-pass selection (same link as the
 * navbar and /heiskort CTA). The new video demonstrates a one-day pass;
 * season passes are purchased in the same shop.
 */
export const LIFT_PASS_URL =
  'https://bjorli.skiperformance.com/no/shopp#/no/buy?skugroup_id=4862';

export interface GuideStep {
  title: string;
  /** Readable text version of the full instruction (always required). */
  text: string;
  /** Optional static explanation shown instead of animated media when the user prefers reduced motion. */
  staticText?: string;
  image?: { src: string; alt: string };
  /** Video may contain calm zoom/pointer highlights; captions optional (owner decision 23.10.2026). */
  video?: { src: string; captionsSrc?: string; poster?: string; staticImage?: { src: string; alt: string } };
  audio?: { src: string };
}

/** Approved steps. Empty until delivered content is approved by the owner. */
export const GUIDE_STEPS: GuideStep[] = [
  {
    title: 'Slik kjøper du heiskort på nett',
    text: 'Velg heiskort og dato i nettbutikken, legg til i handlekurven, og logg inn eller opprett konto. Velg eller registrer Keycard, eller kjøp et nytt hvis du trenger det. Fullfør betalingen. Videoen bruker et dagskort som eksempel; sesongkort kjøper du samme sted.',
    video: { src: GUIDE_VIDEO_SRC, poster: GUIDE_VIDEO_POSTER },
  },
];

/** Shared class names keep the prerendered preview and hydrated card aligned. */
export const GUIDE_HOME_CARD_CLASS = 'mt-4 flex w-full max-w-sm items-center gap-3 rounded-xl border border-snow/50 bg-deep-navy/90 p-2.5 text-left text-snow shadow-lg transition-colors hover:bg-deep-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-snow';
export const GUIDE_HOME_POSTER_CLASS = 'h-[80px] w-[45px] shrink-0 rounded-md object-contain sm:h-[96px] sm:w-[54px]';

export const GUIDE_COPY = {
  title: 'Slik kjøper du heiskort på nett',
  intro: 'Se hvordan du kjøper heiskort i Bjorlis nettbutikk, steg for steg.',
  homeLink: 'Slik kjøper du heiskort på nett',
  homeDetail: 'Se videoguide · 1 min 15 sek',
  skiCenterLink: 'Usikker på hvordan du kjøper heiskort? Se videoen som viser deg steg for steg.',
  buy: 'Kjøp heiskort',
  prev: 'Forrige',
  next: 'Neste',
  close: 'Lukk',
  play: 'Spill av forklaring',
  pause: 'Pause forklaring',
  replay: 'Spill av på nytt',
  videoError: 'Videoen kunne ikke lastes akkurat nå. Du kan fortsatt kjøpe heiskort med knappen nederst.',
  step: (n: number, total: number) => `Steg ${n} av ${total}`,
};

const nonEmpty = (s?: string) => typeof s === 'string' && s.trim().length > 0;

export function isValidStep(s: GuideStep): boolean {
  if (!nonEmpty(s.title) || !nonEmpty(s.text)) return false;
  if (!s.image && !s.video) return false;
  if (s.image && (!nonEmpty(s.image.src) || !nonEmpty(s.image.alt))) return false;
  if (s.video && !nonEmpty(s.video.src)) return false;
  if (s.audio && !nonEmpty(s.audio.src)) return false;
  return true;
}

export function isGuideVisible(
  locale: Locale,
  enabled: boolean = GUIDE_ENABLED,
  steps: GuideStep[] = GUIDE_STEPS,
): boolean {
  return locale === 'no' && enabled === true && steps.length > 0 && steps.every(isValidStep);
}
