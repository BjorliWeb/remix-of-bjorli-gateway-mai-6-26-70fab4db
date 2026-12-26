export type Locale = 'no' | 'en' | 'de' | 'nl' | 'da' | 'sv';

export const LOCALES: Locale[] = ['no', 'en', 'de', 'nl', 'da', 'sv'];

/**
 * Display + technical metadata for each supported locale.
 * - `htmlLang` is used for the <html lang> attribute (BCP 47 short form).
 * - `ogLocale` is the Facebook OpenGraph locale code (xx_YY) used for og:locale
 *   and og:locale:alternate. Norwegian Bokmål is `nb_NO`.
 * - `bcp47` is the full BCP-47 language tag used in JSON-LD `inLanguage`
 *   (Norwegian Bokmål is `nb-NO`).
 */
export const LOCALE_LABELS: Record<
  Locale,
  { name: string; flag: string; short: string; htmlLang: string; ogLocale: string; bcp47: string }
> = {
  no: { name: 'Norsk',      flag: '🇳🇴', short: 'NO', htmlLang: 'no', ogLocale: 'nb_NO', bcp47: 'nb-NO' },
  en: { name: 'English',    flag: '🇬🇧', short: 'EN', htmlLang: 'en', ogLocale: 'en_GB', bcp47: 'en-GB' },
  de: { name: 'Deutsch',    flag: '🇩🇪', short: 'DE', htmlLang: 'de', ogLocale: 'de_DE', bcp47: 'de-DE' },
  nl: { name: 'Nederlands', flag: '🇳🇱', short: 'NL', htmlLang: 'nl', ogLocale: 'nl_NL', bcp47: 'nl-NL' },
  da: { name: 'Dansk',      flag: '🇩🇰', short: 'DA', htmlLang: 'da', ogLocale: 'da_DK', bcp47: 'da-DK' },
  sv: { name: 'Svenska',    flag: '🇸🇪', short: 'SV', htmlLang: 'sv', ogLocale: 'sv_SE', bcp47: 'sv-SE' },
};

/** Locale -> URL prefix. Norwegian is at the root (no prefix). */
export const LOCALE_PREFIX: Record<Locale, string> = {
  no: '',
  en: '/en',
  de: '/de',
  nl: '/nl',
  da: '/da',
  sv: '/sv',
};

export interface Dictionary {
  meta: {
    siteName: string;
    tagline: string;
    winterTagline: string;
  };
  nav: {
    winter: string;
    summer: string;
    skiCenter: string;
    accommodation: string;
    foodDrink: string;
    fjellkafe: string;
    activities: string;
    whatsOn: string;
    tips: string;
    gettingHere: string;
    practicalInfo: string;
    /** Combined weather + webcams page (replaces standalone "Livecams"). */
    weatherWebcams: string;
    buyLiftPass: string;
    findStay: string;
    seeActivities: string;
    menu: string;
    close: string;
    language: string;
  };
  hero: {
    title: string;
    subtitle: string;
    intro: string;
    ctaSkiCenter: string;
    ctaLiftPass: string;
    ctaStay: string;
    /** Optional uppercase eyebrow above the hero headline. */
    eyebrow?: string;
    /** Optional secondary CTA label, e.g. "Se åpningstider og føre". */
    ctaOpening?: string;
  };
  status: {
    liftsOpen: string;
    slopes: string;
    snowDepth: string;
    temperature: string;
    openToday: string;
    livecams: string;
    seeMore: string;
    /** Optional section heading shown above the live status cards. */
    heading?: string;
    /** Optional helper line shown below the live status cards. */
    caption?: string;
  };
  alert: {
    label: string;
    sample: string;
    sampleCta: string;
  };
  /**
   * Live status (Fnugg) and operational updates — LiveFnuggStatus,
   * LiveStatusCards (screen-reader text) and LiveAlertBanner. Templates use
   * {state}, {open}, {total}, {cm} and {deg}.
   */
  live: {
    today: string;
    open: string;
    closed: string;
    unavailable: string;
    seasonClosed: string;
    unconfirmed: string;
    lastReported: string;
    ariaToday: string;
    lastUpdated: string;
    liveSource: string;
    liftsOpen: string;
    slopesOpen: string;
    blockAria: string;
    blockNote: string;
    ariaLifts: string;
    ariaLiftsNA: string;
    ariaSlopes: string;
    ariaSlopesNA: string;
    ariaSnow: string;
    ariaSnowNA: string;
    ariaTemp: string;
    ariaTempNA: string;
    minus: string;
    latestNews: string;
    latestUpdateAria: string;
    seeAllUpdates: string;
    noUpdate: string;
    seeOpeningHours: string;
    photoAlt: string;
    videoPlay: string;
    videoLabel: string;
    videoUnavailable: string;
    videoOnFnugg: string;
    fnuggSource: string;
    /** Shown on non-Norwegian pages above an update written in Norwegian. Empty on NO. */
    originalNorwegian: string;
  };
  intro: {
    title: string;
    body: string;
  };
  planning: {
    title: string;
    subtitle: string;
    items: { title: string; desc: string }[];
  };
  skiCenter: {
    eyebrow: string;
    title: string;
    body: string;
    ctaPrimary: string;
    ctaSecondary: string;
  };
  accommodation: {
    eyebrow: string;
    title: string;
    body: string;
    cta: string;
    /** Optional secondary CTA label. */
    ctaSecondary?: string;
    /** Optional small sub-cards rendered under the accommodation feature. */
    subcards?: { title: string; desc?: string }[];
  };
  tips: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cta: string;
    items: { category: string; title: string; intro: string }[];
  };
  events: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cta: string;
    items: {
      category: string;
      /** Human-readable display date ("5.–6. september 2026"). */
      date: string;
      /**
       * Machine-readable last day of the event (ISO `YYYY-MM-DD`).
       * Drives automatic archiving at 00:00 Europe/Oslo the following day.
       * Missing end date = never archived automatically.
       */
      endDate?: string;
      title: string;
      intro: string;
      image?: string;
      imageAlt?: string;
      ctaLabel?: string;
      ctaUrl?: string;
      /**
       * Publication state. Defaults to `'published'` when missing.
       * `'unpublished'` keeps the source copy but hides the event everywhere.
       * `'archived'` forces the event into the public event archive.
       */
      status?: 'published' | 'unpublished' | 'archived';
    }[];
  };
  beyondAlpine: {
    eyebrow: string;
    title: string;
    body: string;
    items: { title: string; desc: string }[];
  };
  gettingHere: {
    eyebrow: string;
    title: string;
    body: string;
    cta: string;
    seeMap: string;
    cities: { city: string; km: string }[];
    enturNote: string;
    /** Optional card-specific text on the getting-here page; falls back to `body`. */
    carBody?: string;
    trainTitle?: string;
    trainBody?: string;
    /**
     * International flight access positioning. Optional — only DA / NL / EN
     * are populated today. Renders on the Getting Here page. Use careful
     * language ("in relevant periods", "check current airline schedules").
     */
    flightAccess?: {
      eyebrow: string;
      title: string;
      body: string;
      note: string;
    };
  };
  summerTeaser: {
    eyebrow: string;
    title: string;
    body: string;
    cta: string;
  };
  news: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cta: string;
    items: {
      category: string;
      date: string;
      title: string;
      intro: string;
      /** Explicit slug — keeps a published URL stable when the title changes. */
      slug?: string;
      /** Full article body. Falls back to `intro` when omitted. */
      body?: string;
      /** Hero image override. Falls back to the rotating news images. */
      image?: string;
      /** `unpublished` keeps the source copy but hides the story everywhere. */
      status?: 'published' | 'unpublished';
      seoTitle?: string;
      seoDescription?: string;
      /** Optional CTA; only rendered while `ctaFromDate` (if set) has passed. */
      ctaLabel?: string;
      ctaHref?: string;
      /** ISO date from which the CTA replaces `preCtaNote`. */
      ctaFromDate?: string;
      /** Shown instead of the CTA before `ctaFromDate`. */
      preCtaNote?: string;
    }[];
  };
  faq: {
    eyebrow: string;
    title: string;
    items: { q: string; a: string }[];
  };
  footer: {
    aboutTitle: string;
    aboutBody: string;
    winterTitle: string;
    summerTitle: string;
    planTitle: string;
    contactTitle: string;
    address: string;
    rights: string;
    company: string;
    privacy: string;
    cookies: string;
    winterLinks: { label: string; href: string }[];
    summerLinks: { label: string; href: string }[];
    planLinks: { label: string; href: string }[];
  };
  common: {
    readMore: string;
    seeAll: string;
    learnMore: string;
  };
  listing: {
    backHome: string;
    breadcrumbHome: string;
    notFound: string;
    relatedTitle: string;
    publishedOn: string;
    pageTipsTitle: string;
    pageTipsIntro: string;
    pageEventsTitle: string;
    pageEventsIntro: string;
    /* Event archive (finished events). */
    eventsArchiveTitle?: string;
    eventsArchiveIntro?: string;
    eventsArchiveLink?: string;
    eventEndedLabel?: string;
    /* Submitted event action buttons (labels follow the page language). */
    eventBuyTickets: string;
    eventRegister: string;
    eventVisitWebsite: string;
    eventsArchiveEmpty?: string;
    pageNewsTitle: string;
    pageNewsIntro: string;
    pageActivitiesTitle: string;
    pageActivitiesIntro: string;
    pageGettingHereTitle: string;
    pageGettingHereIntro: string;
    /* Optional UI for the listing/detail templates. Falls back to NO/EN. */
    filterAll?: string;
    filterCategory?: string;
    filterSeason?: string;
    filterDate?: string;
    datePlaceholder?: string;
    filterReset?: string;
    seasonWinter?: string;
    seasonSummer?: string;
    seasonAllYear?: string;
    viewCalendar?: string;
    viewList?: string;
    loadMore?: string;
    featured?: string;
    seoPlaceholderTitle?: string;
    seoPlaceholderBody?: string;
    sectionWinter?: string;
    sectionSummer?: string;
    sectionFamily?: string;
  };
  summer: {
    badge: string;
    title: string;
    subtitle: string;
    intro: string;
    ctaExplore: string;
    ctaActivities: string;
    ctaStay: string;
    /** Optional secondary plan-trip CTA. */
    ctaPlan?: string;
    /** Optional uppercase eyebrow for the summer hero. */
    eyebrow?: string;
    /** Optional title for the "Opplev sommeren" intro section on the summer homepage. */
    introTitle?: string;
    activitiesTitle: string;
    activitiesSubtitle: string;
    activities: { title: string; desc: string }[];
    winterTeaserTitle: string;
    winterTeaserBody: string;
    winterTeaserCta: string;
    /** Optional eyebrow above the winter teaser on the summer homepage. */
    winterTeaserEyebrow?: string;
    /** Optional food & drink feature block on the summer homepage. */
    foodDrink?: {
      eyebrow: string;
      title: string;
      body: string;
      cta: string;
      imageAlt?: string;
    };
    /** Optional "Bjorli as basecamp" content block (summer page). */
    basecamp?: {
      eyebrow: string;
      title: string;
      body: string;
      items: { title: string; desc: string }[];
      ctaActivities: string;
      ctaPlan: string;
    };
  };
  /** Optional "Why Bjorli?" benefit section, used on both winter and summer. */
  whyBjorli?: {
    eyebrow: string;
    title: string;
    items: { title: string; desc: string; icon?: string }[];
  };
}