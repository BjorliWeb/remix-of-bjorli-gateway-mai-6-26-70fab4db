/**
 * Lift pass purchase guide (heiskort). Node-safe content + activation.
 *
 * Visibility requires ALL of: an explicitly approved locale, GUIDE_ENABLED === true and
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
export const GUIDE_EN_VIDEO_SRC = '/video/bjorli-lift-pass-guide-2026-27-en.mp4';
export const GUIDE_EN_VIDEO_POSTER = '/video/bjorli-lift-pass-guide-2026-27-en-poster.jpg';

/** Explicit activation flag. Keep false until content is delivered and approved. */
export const GUIDE_ENABLED = true;

/**
 * Buy button target: the site's general lift-pass selection (same link as the
 * navbar and /heiskort CTA). The new video demonstrates a one-day pass;
 * season passes are purchased in the same shop.
 */
export const LIFT_PASS_URL =
  'https://bjorli.skiperformance.com/no/shopp#/no/buy?skugroup_id=4862';

// SKIPerformance offers English and Norwegian storefronts. Keep the existing
// Norwegian deep link; the English shop lets international visitors select passes.
export const LIFT_PASS_EN_URL = 'https://bjorli.skiperformance.com/en/store';

export interface GuideStep {
  title: string;
  /** Readable text version of the full instruction (always required). */
  text: string;
  /** Optional static explanation shown instead of animated media when the user prefers reduced motion. */
  staticText?: string;
  image?: { src: string; alt: string };
  /** Video may contain calm zoom/pointer highlights; captions optional (owner decision 23.10.2026). */
  video?: { src: string; language?: 'no' | 'en'; captionsSrc?: string; poster?: string; staticImage?: { src: string; alt: string } };
  audio?: { src: string };
}

/** Approved steps. Empty until delivered content is approved by the owner. */
export const GUIDE_STEPS: GuideStep[] = [
  {
    title: 'Slik kjøper du heiskort på nett',
    text: 'Velg heiskort og dato i nettbutikken, legg til i handlekurven, og logg inn eller opprett konto. Velg eller registrer Keycard, eller kjøp et nytt hvis du trenger det. Fullfør betalingen. Videoen bruker et dagskort som eksempel; sesongkort kjøper du samme sted.',
    video: { src: GUIDE_VIDEO_SRC, poster: GUIDE_VIDEO_POSTER, language: 'no' },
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

/** Approved by the owner on 27.12.2026: English video on every non-Norwegian locale,
 * with localised surrounding instructions and an explicit English-language label. */
const APPROVED_LOCALES: readonly Locale[] = ['no', 'en', 'de', 'nl', 'da', 'sv'];
type GuideCopy = typeof GUIDE_COPY;
const localized: Record<Exclude<Locale, 'no'>, { copy: GuideCopy; text: string }> = {
  en: {
    copy: {
      title: 'How to buy lift passes online', intro: 'See how to buy lift passes in the Bjorli online shop, step by step.',
      homeLink: 'How to buy lift passes online', homeDetail: 'Watch video guide · 1 min 15 sec',
      skiCenterLink: 'Not sure how to buy lift passes? Watch the step-by-step video.',
      buy: 'Buy lift passes', prev: 'Previous', next: 'Next', close: 'Close', play: 'Play explanation', pause: 'Pause explanation', replay: 'Play again',
      videoError: 'The video could not load right now. You can still buy lift passes using the button below.', step: (n, total) => `Step ${n} of ${total}`,
    },
    text: 'Choose your lift pass and date in the online shop, add it to your basket, and sign in or create an account. Select or register a Keycard, or buy a new one if needed. Complete the payment. The video uses a day pass as an example; season passes are available in the same shop.',
  },
  de: {
    copy: {
      title: 'So kaufst du deinen Skipass online', intro: 'Schritt für Schritt zum Skipass im Bjorli-Onlineshop. Das Video ist auf Englisch.',
      homeLink: 'So kaufst du deinen Skipass online', homeDetail: 'Video auf Englisch · 1 Min. 15 Sek.',
      skiCenterLink: 'Wie kaufe ich einen Skipass? Schau dir das englische Anleitungsvideo an.',
      buy: 'Skipass kaufen', prev: 'Zurück', next: 'Weiter', close: 'Schließen', play: 'Erklärung abspielen', pause: 'Erklärung pausieren', replay: 'Erneut abspielen',
      videoError: 'Das Video konnte gerade nicht geladen werden. Über die Schaltfläche unten kannst du weiterhin Skipässe kaufen.', step: (n, total) => `Schritt ${n} von ${total}`,
    },
    text: 'Wähle im Onlineshop Skipass und Datum aus, lege den Pass in den Warenkorb und melde dich an oder erstelle ein Konto. Wähle eine Keycard aus, registriere sie oder kaufe bei Bedarf eine neue. Schließe die Zahlung ab. Das Video zeigt einen Tagespass als Beispiel; Saisonpässe erhältst du im selben Shop.',
  },
  nl: {
    copy: {
      title: 'Zo koop je online een skipas', intro: 'Bekijk stap voor stap hoe je skipassen koopt in de webshop van Bjorli. De video is in het Engels.',
      homeLink: 'Zo koop je online een skipas', homeDetail: 'Video in het Engels · 1 min 15 sec',
      skiCenterLink: 'Hoe koop je een skipas? Bekijk de Engelstalige instructievideo.',
      buy: 'Koop skipas', prev: 'Vorige', next: 'Volgende', close: 'Sluiten', play: 'Uitleg afspelen', pause: 'Uitleg pauzeren', replay: 'Opnieuw afspelen',
      videoError: 'De video kan momenteel niet worden geladen. Je kunt nog steeds skipassen kopen via de knop hieronder.', step: (n, total) => `Stap ${n} van ${total}`,
    },
    text: 'Kies je skipas en datum in de webshop, voeg de pas toe aan je winkelmandje en log in of maak een account aan. Selecteer of registreer een Keycard, of koop een nieuwe als dat nodig is. Rond de betaling af. De video gebruikt een dagpas als voorbeeld; seizoenspassen koop je in dezelfde webshop.',
  },
  da: {
    copy: {
      title: 'Sådan køber du liftkort online', intro: 'Se trin for trin, hvordan du køber liftkort i Bjorlis netbutik. Videoen er på engelsk.',
      homeLink: 'Sådan køber du liftkort online', homeDetail: 'Video på engelsk · 1 min. 15 sek.',
      skiCenterLink: 'Er du i tvivl om, hvordan du køber liftkort? Se den engelske videoguide.',
      buy: 'Køb liftkort', prev: 'Forrige', next: 'Næste', close: 'Luk', play: 'Afspil forklaring', pause: 'Sæt forklaring på pause', replay: 'Afspil igen',
      videoError: 'Videoen kunne ikke indlæses lige nu. Du kan stadig købe liftkort via knappen nedenfor.', step: (n, total) => `Trin ${n} af ${total}`,
    },
    text: 'Vælg liftkort og dato i netbutikken, læg kortet i indkøbskurven, og log ind eller opret en konto. Vælg eller registrer et Keycard, eller køb et nyt, hvis du har brug for det. Gennemfør betalingen. Videoen bruger et dagskort som eksempel; sæsonkort køber du samme sted.',
  },
  sv: {
    copy: {
      title: 'Så köper du liftkort online', intro: 'Se steg för steg hur du köper liftkort i Bjorlis webbutik. Videon är på engelska.',
      homeLink: 'Så köper du liftkort online', homeDetail: 'Video på engelska · 1 min 15 sek',
      skiCenterLink: 'Osäker på hur du köper liftkort? Se den engelska videoguiden.',
      buy: 'Köp liftkort', prev: 'Föregående', next: 'Nästa', close: 'Stäng', play: 'Spela upp förklaring', pause: 'Pausa förklaring', replay: 'Spela upp igen',
      videoError: 'Videon kunde inte laddas just nu. Du kan fortfarande köpa liftkort med knappen nedan.', step: (n, total) => `Steg ${n} av ${total}`,
    },
    text: 'Välj liftkort och datum i webbutiken, lägg kortet i varukorgen och logga in eller skapa ett konto. Välj eller registrera ett Keycard, eller köp ett nytt om du behöver det. Slutför betalningen. Videon visar ett dagskort som exempel; säsongskort köper du i samma webbutik.',
  },
};

export function getGuide(locale: Locale) {
  if (locale === 'no') return { copy: GUIDE_COPY, steps: GUIDE_STEPS, videoSrc: GUIDE_VIDEO_SRC, poster: GUIDE_VIDEO_POSTER, buyUrl: LIFT_PASS_URL };
  const { copy, text } = localized[locale];
  const steps: GuideStep[] = [{ title: copy.title, text, video: { src: GUIDE_EN_VIDEO_SRC, poster: GUIDE_EN_VIDEO_POSTER, language: 'en' } }];
  return { copy, steps, videoSrc: GUIDE_EN_VIDEO_SRC, poster: GUIDE_EN_VIDEO_POSTER, buyUrl: LIFT_PASS_EN_URL };
}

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
  steps: GuideStep[] = getGuide(locale).steps,
): boolean {
  return APPROVED_LOCALES.includes(locale) && enabled === true && steps.length > 0 && steps.every(isValidStep);
}
