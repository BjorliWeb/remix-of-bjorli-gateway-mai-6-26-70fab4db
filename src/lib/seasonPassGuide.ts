/**
 * Season pass purchase guide (sesongkort). Node-safe content + activation.
 *
 * Visibility requires ALL of: Norwegian locale, GUIDE_ENABLED === true and
 * every step passing validation. Content alone never activates the guide.
 */
import type { Locale } from '@/i18n/locales/types';

/**
 * Guide video + poster, served as static files from public/video so the URL
 * is stable and works on Cloudflare Pages. (The former Lovable asset pointers
 * resolved to /__l5e/assets-v1/..., a route that exists only in Lovable's
 * hosting — on bjorli.no it returned the HTML 404 page.) Binary-identical to
 * the originals uploaded 23.10.2026 (19 155 297 / 134 428 bytes); keep files
 * under Cloudflare Pages' 25 MiB per-file limit.
 */
export const GUIDE_VIDEO_SRC = '/video/bjorli-sesongkort-veiledning.mp4';
export const GUIDE_VIDEO_POSTER = '/video/bjorli-sesongkort-veiledning-poster.jpg';

/** Explicit activation flag. Keep false until content is delivered and approved. */
export const GUIDE_ENABLED = true;

/**
 * Buy button target: the site's general lift-pass selection (same link as the
 * navbar and /heiskort CTA). The guide covers every lift-pass type; the video
 * only uses a season pass as its example (owner, 29.11.2026).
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
    title: 'Slik kjøper du heiskort',
    text: 'Videoen hjelper deg gjennom kjøpet, fra valg av heiskort til betaling. Den bruker sesongkort som eksempel, men fremgangsmåten gjelder alle heiskortvarianter. Trykk på avspilling for å starte.',
    video: { src: GUIDE_VIDEO_SRC, poster: GUIDE_VIDEO_POSTER },
  },
];

export const GUIDE_COPY = {
  title: 'Slik kjøper du heiskort',
  intro: 'Se hvordan du kjøper heiskort i Bjorlis nettbutikk, steg for steg.',
  homeLink: 'Slik kjøper du heiskort',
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
