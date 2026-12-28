/**
 * Static prerender — Wave 1 + Wave 2 public routes.
 *
 * Approach (see docs handoff):
 *  - This is a client-side React SPA (createRoot in src/main.tsx). React
 *    fully replaces the #root DOM on mount, so any prerendered body cannot
 *    cause a hydration mismatch. That makes template-based prerender the
 *    safest equivalent to StaticRouter for this specific codebase.
 *  - We generate one HTML file per (canonical route x locale) for the
 *    routes listed in ROUTES below (Wave 1 hubs + Wave 2 static content,
 *    hubs and summer sub-pages). Each emitted file contains:
 *      • correct <html lang>
 *      • localized <title>, <meta description>
 *      • self-referencing canonical
 *      • full hreflang alternates + x-default
 *      • og:title/description/locale/url + twitter:*
 *      • WebPage JSON-LD (+ TouristDestination on home, id="jsonld-org"
 *        so runtime SEOHead takes it over instead of duplicating)
 *      • meaningful semantic <body> skeleton: H1 + lead + supporting
 *        paragraph (routeLeads.ts, distinct from title/description),
 *        expanded crawlable nav and per-page related links
 *  - The Vite-generated bundle <script> tag from dist/index.html is
 *    preserved verbatim so client hydration/CSR takes over exactly as
 *    today. Runtime-only widgets (GA4/consent, Turnstile, contact form,
 *    event form, Fnugg, webcams, alerts) remain client-only.
 *
 * Detail routes (`/nyheter/:slug`, `/arrangementer/:slug`, `/tips/:slug`,
 * `/aktiviteter/:slug`) ARE prerendered, from the build-time CMS snapshot
 * written by scripts/export-cms-content.ts: editorial content plus
 * that snapshot: approved admin events are included (archived ones noindex) and
 * prerendered with the same status rule as the live listing.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TrainGuide, SeasonHistory, FamilyBudget, FjordLink, PlanningTipExtra } from '../src/components/PlanningGuides';
import { getGuide, GUIDE_HOME_CARD_CLASS, GUIDE_HOME_POSTER_CLASS, isGuideVisible } from '../src/lib/seasonPassGuide';
import { PRACTICAL_SHORTCUTS, PRACTICAL_SHORTCUTS_LABEL } from '../src/lib/practicalShortcuts';
import { TRAILS, TRAIL_COPY, trailId, trailSummary } from '../src/lib/trails/trails';
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { APP_SHELL_ROUTES, appShellHtml, notFoundHtml, parseRedirectSources, findLinkProblems } from './lib/linkCheck';
import { dirname, resolve } from 'node:path';

import { LOCALES, LOCALE_LABELS, LOCALE_PREFIX, type Locale } from '../src/i18n/locales/types';
import { ROUTE_SLUGS, slugForCanonical, type CanonicalRoute } from '../src/i18n/routes';
import { ogImageForCanonicalPath, seoForCanonicalPath, type RouteSeoEntry } from '../src/lib/seo/routeSeo';
import { getPublishedFoodSnapshot } from '../src/lib/food/published';
import { fjellkafeView, foodOpeningDisplay } from '../src/lib/food/views';
import { foodHoursTable, OPENING_HOURS_HEADING } from '../src/lib/food/hoursTable';
import { publicFoodSource, venueFromSnapshot } from '../src/lib/food/content';
import { ROUTE_LEADS, leadForCanonicalPath, type RouteLeadEntry } from '../src/lib/seo/routeLeads';
import { buildWebPage } from '../src/lib/seo/schema';
import {
  buildBusinessLd,
  buildRouteSchemas,
  businessRef,
  SCHEMA_IDS,
} from '../src/lib/seo/routeSchema';
import { SKI_HOLIDAY_LOCALES, SKI_HOLIDAY_PAGES } from '../src/lib/seo/skiHolidayNorwaySeo';
import { absoluteUrl, normalizeInternalPath, CANONICAL_ORIGIN } from '../src/lib/url/normalizeInternalPath';
import { EVENTS_ARCHIVE_SEO, eventsArchivePath } from '../src/lib/events/archive';
import { localizeHref } from '../src/i18n/localizeHref';
import { hasRichMarkup, isExternalHref, parseRichText } from '../src/lib/content/richText';
import { formatEventCategory } from '../src/lib/events/displayFormat';
import { getHomepageData } from '../src/lib/cms/homepageData';
import { getSkiCenterData } from '../src/lib/cms/skiCenterData';
import { alpineFactsHtml, nordicPageHtml, trailMapPageHtml, weatherNordicHtml } from './lib/resortFactsHtml';
import { getOpeningHoursData } from '../src/lib/cms/openingHoursData';
import { openingHoursCopy, publicOpeningSections } from '../src/lib/openingHours/seasonView';
import { osloToday } from '../src/lib/openingHours/season';
import { formatFoodPrice } from '../src/lib/food/openingHours';
import { getSkiSchoolData } from '../src/lib/cms/skiSchoolData';
import { getSubPageData, isSubPageSlug } from '../src/lib/cms/subpageData';
import { getActiveHomepageCampaign, isCampaignCtaActive } from '../src/lib/cms/campaignData';
import {
  DETAIL_KINDS,
  KIND_ROUTE,
  bodyText,
  buildTranslationGroups,
  detailPath,
  isIsoDate,
  loadSnapshot,
  type DetailKind,
  type SnapshotEntry,
} from './lib/cmsSnapshot';

const DIST = resolve(process.cwd(), process.env.BJORLI_DIST_DIR || 'dist');
/**
 * Indexable URLs are pinned to the canonical apex origin regardless of the
 * build environment: a preview build must never bake a *.pages.dev or www
 * host into canonical / hreflang / og:url / JSON-LD.
 */
const ORIGIN = CANONICAL_ORIGIN;

/** Localized public path for a canonical route key. */
const pathFor = (canonical: CanonicalRoute, locale: Locale): string => {
  if (canonical === 'home') return normalizeInternalPath(LOCALE_PREFIX[locale] || '/');
  const slug = slugForCanonical(canonical, locale);
  return normalizeInternalPath(`${LOCALE_PREFIX[locale] || ''}/${slug}`);
};

/**
 * Canonical routes that get a prerendered HTML file per locale.
 *
 * Wave 1: primary destination hubs. Wave 2: static content pages, listing
 * hubs and summer sub-pages exposed in the audit report. Notes:
 *  - `handel` is a Norwegian-only page and is NOT in the CanonicalRoute
 *    registry — handled as a special case at the bottom of run().
 *  - `livecams` is intentionally excluded (Cloudflare 301 → vaer-og-webkamera).
 *  - `praktisk-info` is unpublished (see App.tsx) — do not prerender.
 *  - `ski-holiday-norway` is a CMS-driven landing without a ROUTE_SEO
 *    entry; skipped here, revisit when the CMS ships.
 */
const ROUTES: CanonicalRoute[] = [
  // Wave 1
  'home',
  'sommer',
  'vinter',
  'skisenter',
  'overnatting',
  'mat-og-drikke',
  'fjellkafe',
  'vaer-og-webkamera',
  'arrangementer',
  'kontakt',
  // Wave 2 — static content
  'heiskort',
  'apningstider',
  'skiskole',
  'skiutleie',
  'reisen-hit',
  'parkering',
  'personvern',
  'salgsbetingelser',
  'loypekart',
  'live',
  // Wave 2 — listing hubs (index only; detail :slug pages skipped)
  'tips',
  'nyheter',
  'aktiviteter',
  // Wave 2 — activity / summer sub-pages
  'langrenn',
  'fotturer',
  'sykling',
  'familie',
  'fiske',
  'gardsbesok',
  'golden-train',
  'romsdalsgondolen',
  'sagelva',
];

const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

interface HreflangAlt {
  hreflang: string;
  href: string;
}

const buildHref = (locale: Locale, canonical: CanonicalRoute): string => {
  const prefix = LOCALE_PREFIX[locale];
  if (canonical === 'home') return absoluteUrl(prefix || '/', ORIGIN);
  const slug = slugForCanonical(canonical, locale);
  return absoluteUrl((prefix || '') + '/' + slug, ORIGIN);
};

const buildHreflangs = (canonical: CanonicalRoute): HreflangAlt[] => {
  const alts: HreflangAlt[] = [];
  for (const loc of LOCALES) {
    alts.push({ hreflang: LOCALE_LABELS[loc].htmlLang, href: buildHref(loc, canonical) });
  }
  alts.push({ hreflang: 'x-default', href: buildHref('en', canonical) });
  return alts;
};

/**
 * Link targets for the crawlable nav + related-links sections. `handel`
 * is not a CanonicalRoute (Norwegian-only page outside the registry) so
 * links model it explicitly; it is filtered out for non-NO locales.
 */
type LinkTarget = CanonicalRoute | 'handel';

/**
 * Human-readable link labels for the prerender skeleton. Kept local to this
 * script so we don't couple the build-time renderer to runtime i18n bundles.
 * Only used for the crawler-visible nav/related links; React replaces this
 * on mount. `handel` has a label only in Norwegian (page is NO-only).
 */
const PAGE_LABELS: Record<Locale, Partial<Record<LinkTarget, string>>> = {
  no: {
    home: 'Bjorli', sommer: 'Sommer', vinter: 'Vinter', aktiviteter: 'Aktiviteter',
    'vaer-og-webkamera': 'Vær og webkamera', arrangementer: 'Hva skjer',
    skisenter: 'Bjorli Skisenter', overnatting: 'Overnatting', 'mat-og-drikke': 'Mat og drikke', fjellkafe: 'Fjellkafe',
    handel: 'Handel', kontakt: 'Kontakt', fotturer: 'Fotturer', sykling: 'Sykling',
    fiske: 'Fiske', familie: 'Familie', gardsbesok: 'Gårdsbesøk', 'golden-train': 'Golden Train',
    romsdalsgondolen: 'Romsdalsgondolen', sagelva: 'Sagelva', heiskort: 'Heiskort',
    apningstider: 'Åpningstider', skiskole: 'Skiskole', skiutleie: 'Skiutleie',
    nyheter: 'Nyheter', tips: 'Tips',
  },
  en: {
    home: 'Bjorli', sommer: 'Summer', vinter: 'Winter', aktiviteter: 'Things to do',
    'vaer-og-webkamera': 'Weather & webcams', arrangementer: 'What’s on',
    skisenter: 'Bjorli Ski Resort', overnatting: 'Where to stay', 'mat-og-drikke': 'Food & drink', fjellkafe: 'Fjellkafe',
    kontakt: 'Contact', fotturer: 'Hiking', sykling: 'Cycling',
    fiske: 'Fishing', familie: 'Family', gardsbesok: 'Farm visits', 'golden-train': 'Golden Train',
    romsdalsgondolen: 'Romsdalsgondolen', sagelva: 'Sagelva', heiskort: 'Lift passes',
    apningstider: 'Opening times', skiskole: 'Ski school', skiutleie: 'Ski hire',
    nyheter: 'News', tips: 'Tips',
  },
  de: {
    home: 'Bjorli', sommer: 'Sommer', vinter: 'Winter', aktiviteter: 'Aktivitäten',
    'vaer-og-webkamera': 'Wetter und Webcams', arrangementer: 'Veranstaltungen',
    skisenter: 'Bjorli Skigebiet', overnatting: 'Unterkunft', 'mat-og-drikke': 'Essen und Trinken', fjellkafe: 'Fjellkafe',
    kontakt: 'Kontakt', fotturer: 'Wandern', sykling: 'Radfahren',
    fiske: 'Angeln', familie: 'Familie', gardsbesok: 'Hofbesuche', 'golden-train': 'Golden Train',
    romsdalsgondolen: 'Romsdalsgondolen', sagelva: 'Sagelva', heiskort: 'Skipässe',
    apningstider: 'Öffnungszeiten', skiskole: 'Skischule', skiutleie: 'Skiverleih',
    nyheter: 'Neuigkeiten', tips: 'Tipps',
  },
  nl: {
    home: 'Bjorli', sommer: 'Zomer', vinter: 'Winter', aktiviteter: 'Activiteiten',
    'vaer-og-webkamera': 'Weer en webcams', arrangementer: 'Evenementen',
    skisenter: 'Bjorli Skigebied', overnatting: 'Accommodatie', 'mat-og-drikke': 'Eten en drinken', fjellkafe: 'Fjellkafe',
    kontakt: 'Contact', fotturer: 'Wandelen', sykling: 'Fietsen',
    fiske: 'Vissen', familie: 'Familie', gardsbesok: 'Boerderijbezoek', 'golden-train': 'Golden Train',
    romsdalsgondolen: 'Romsdalsgondolen', sagelva: 'Sagelva', heiskort: 'Skipassen',
    apningstider: 'Openingstijden', skiskole: 'Skischool', skiutleie: 'Skiverhuur',
    nyheter: 'Nieuws', tips: 'Tips',
  },
  da: {
    home: 'Bjorli', sommer: 'Sommer', vinter: 'Vinter', aktiviteter: 'Aktiviteter',
    'vaer-og-webkamera': 'Vejr og webcams', arrangementer: 'Det sker',
    skisenter: 'Bjorli Skicenter', overnatting: 'Overnatning', 'mat-og-drikke': 'Mad og drikke', fjellkafe: 'Fjellkafe',
    kontakt: 'Kontakt', fotturer: 'Vandring', sykling: 'Cykling',
    fiske: 'Fiskeri', familie: 'Familie', gardsbesok: 'Gårdsbesøg', 'golden-train': 'Golden Train',
    romsdalsgondolen: 'Romsdalsgondolen', sagelva: 'Sagelva', heiskort: 'Liftkort',
    apningstider: 'Åbningstider', skiskole: 'Skiskole', skiutleie: 'Skiudlejning',
    nyheter: 'Nyheder', tips: 'Tips',
  },
  sv: {
    home: 'Bjorli', sommer: 'Sommar', vinter: 'Vinter', aktiviteter: 'Aktiviteter',
    'vaer-og-webkamera': 'Väder och webbkameror', arrangementer: 'På gång',
    skisenter: 'Bjorli Skidanläggning', overnatting: 'Boende', 'mat-og-drikke': 'Mat och dryck', fjellkafe: 'Fjellkafe',
    kontakt: 'Kontakt', fotturer: 'Vandring', sykling: 'Cykling',
    fiske: 'Fiske', familie: 'Familj', gardsbesok: 'Gårdsbesök', 'golden-train': 'Golden Train',
    romsdalsgondolen: 'Romsdalsgondolen', sagelva: 'Sagelva', heiskort: 'Liftkort',
    apningstider: 'Öppettider', skiskole: 'Skidskola', skiutleie: 'Skiduthyrning',
    nyheter: 'Nyheter', tips: 'Tips',
  },
};

/** Crawlable primary nav — the main destination sections in site order. */
const NAV_ROUTES: LinkTarget[] = [
  'home', 'sommer', 'vinter', 'aktiviteter', 'vaer-og-webkamera', 'arrangementer',
  'skisenter', 'overnatting', 'mat-og-drikke', 'handel', 'kontakt',
];

/**
 * Page-specific related links ("Se også") for priority routes. Routes not
 * listed here render no related section — just the primary nav.
 */
const RELATED_LINKS: Partial<Record<LinkTarget, LinkTarget[]>> = {
  home: ['sommer', 'vinter', 'aktiviteter', 'vaer-og-webkamera', 'overnatting', 'arrangementer'],
  sommer: ['fotturer', 'sykling', 'fiske', 'familie', 'overnatting', 'vaer-og-webkamera'],
  vinter: ['skisenter', 'heiskort', 'apningstider', 'skiskole', 'skiutleie', 'vaer-og-webkamera'],
  aktiviteter: ['fotturer', 'sykling', 'fiske', 'familie', 'gardsbesok', 'golden-train', 'romsdalsgondolen', 'sagelva'],
  'vaer-og-webkamera': ['sommer', 'vinter', 'aktiviteter', 'skisenter', 'overnatting'],
  overnatting: ['aktiviteter', 'vaer-og-webkamera', 'mat-og-drikke', 'skisenter'],
  skisenter: ['heiskort', 'apningstider', 'skiskole', 'skiutleie', 'vaer-og-webkamera'],
  'mat-og-drikke': ['fjellkafe', 'overnatting', 'aktiviteter', 'handel'],
  fjellkafe: ['mat-og-drikke', 'apningstider', 'overnatting'],
  handel: ['mat-og-drikke', 'overnatting', 'aktiviteter'],
  kontakt: ['overnatting', 'vaer-og-webkamera', 'aktiviteter'],
  sykling: ['fotturer', 'fiske', 'sommer', 'aktiviteter', 'overnatting'],
  fotturer: ['sykling', 'fiske', 'familie', 'sommer', 'overnatting'],
  fiske: ['fotturer', 'sykling', 'sommer', 'overnatting'],
  familie: ['aktiviteter', 'sommer', 'vinter', 'overnatting', 'arrangementer'],
  arrangementer: ['aktiviteter', 'overnatting', 'vaer-og-webkamera', 'mat-og-drikke'],
};

const RELATED_HEADING: Record<Locale, string> = {
  no: 'Se også', en: 'See also', de: 'Siehe auch', nl: 'Zie ook', da: 'Se også', sv: 'Se även',
};

/** Href for a link target in a given locale. `handel` exists only at /handel (NO). */
const hrefForTarget = (target: LinkTarget, locale: Locale): string => {
  const prefix = LOCALE_PREFIX[locale] || '';
  if (target === 'handel') return normalizeInternalPath('/handel');
  if (target === 'home') return normalizeInternalPath(prefix || '/');
  return normalizeInternalPath(`${prefix}/${slugForCanonical(target, locale)}`);
};

/** Localized nav/related link list; drops `handel` outside Norwegian. */
const linksFor = (targets: LinkTarget[], locale: Locale): { label: string; href: string }[] =>
  targets
    .filter((t) => t !== 'handel' || locale === 'no')
    .map((t) => ({ label: PAGE_LABELS[locale][t] ?? t, href: hrefForTarget(t, locale) }));


/** Shared skeleton styling — mirrors the live site's tokens (Mulish body,
 *  warm snow background, dark navy top bar). */
const SKELETON_FONT = "Mulish,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
const SKELETON_PAGE_STYLE = `min-height:100vh;font-family:${SKELETON_FONT};color:#0a2540;background:hsl(var(--background))`;
const SKELETON_HEADER_STYLE =
  'display:flex;align-items:center;padding:0 1rem';

/** Hashed homepage hero images from dist/assets (same files the React hero
 *  loads, so the skeleton and the live hero show the identical picture). */
const HOME_HERO_SOURCES = {
  mobile: 'bjorli-stolheis-fjellutsikt-vinter-',
  desktop: 'bjorli-vinter-skisenter-toppstasjon-oversikt-mars-',
} as const;
let homeHeroCache: { mobile: string; desktop: string } | null | undefined;
const homeHeroAssets = (): { mobile: string; desktop: string } | null => {
  if (homeHeroCache !== undefined) return homeHeroCache;
  const dir = resolve(DIST, 'assets');
  const files = existsSync(dir) ? readdirSync(dir) : [];
  const pick = (prefix: string) => {
    const hits = files.filter((f) => f.startsWith(prefix) && /\.(jpe?g|webp|avif|png)$/.test(f));
    return hits.length === 1 ? `/assets/${hits[0]}` : null;
  };
  const mobile = pick(HOME_HERO_SOURCES.mobile);
  const desktop = pick(HOME_HERO_SOURCES.desktop);
  homeHeroCache = mobile && desktop ? { mobile, desktop } : null;
  if (!homeHeroCache) console.warn('[prerender] homepage hero assets not found — skeleton hero falls back to a plain dark block');
  return homeHeroCache;
};

/** The CMS snapshot is exported through Vite's dev SSR loader, so bundled
 *  image imports arrive as source URLs (`/src/assets/photos/x.jpg`) that do
 *  not exist in production. Map each to the hashed file `vite build` emitted
 *  for the same import (`/assets/x-<hash>.jpg`), so first HTML shows the
 *  picture React loads after hydration. No unique match fails the build. */
let distAssetFiles: string[] | undefined;
const builtAssetUrl = (src: string): string => {
  if (!src.startsWith('/src/assets/')) return src;
  const dir = resolve(DIST, 'assets');
  distAssetFiles ??= existsSync(dir) ? readdirSync(dir) : [];
  const file = src.slice(src.lastIndexOf('/') + 1);
  const dot = file.lastIndexOf('.');
  const stem = file.slice(0, dot);
  const ext = file.slice(dot);
  const hits = distAssetFiles.filter(
    (f) => f.startsWith(`${stem}-`) && f.endsWith(ext) && /^[\w-]{8}$/.test(f.slice(stem.length + 1, -ext.length)),
  );
  if (hits.length !== 1) {
    throw new Error(`[prerender] ${src}: expected one built file in dist/assets, found ${hits.length}`);
  }
  return `/assets/${hits[0]}`;
};

/** <head> preloads for the homepage hero: one image per viewport, fetched
 *  in parallel with the JS bundle instead of after React has rendered. */
const homeHeroPreloads = (): string => {
  const hero = homeHeroAssets();
  if (!hero) return '';
  return [
    `<link rel="preload" href="/fonts/fraunces-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin />`,
    `<link rel="preload" as="image" href="${hero.desktop}" fetchpriority="high" />`,
  ].join('\n    ');
};


/** The official wordmark, read from the same component the live navbar
 *  renders, so the skeleton shows the real logo instead of plain text. */
let wordmarkCache: string | null | undefined;
const wordmarkSvg = (label: string): string | null => {
  if (wordmarkCache === undefined) {
    try {
      const src = readFileSync(resolve(process.cwd(), 'src/components/BjorliWordmark.tsx'), 'utf8');
      const viewBox = src.match(/viewBox="([^"]+)"/)?.[1];
      const paths = Array.from(src.matchAll(/<path d="([^"]+)"/g)).map((m) => `<path d="${m[1]}"/>`);
      wordmarkCache = viewBox && paths.length ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="currentColor" role="img" aria-label="__LABEL__" class="h-8 lg:h-9 w-auto" height="32" style="display:block">${paths.join('')}</svg>` : null;
    } catch {
      wordmarkCache = null;
    }
  }
  return wordmarkCache ? wordmarkCache.replace('__LABEL__', escapeHtml(label)) : null;
};

/** Shared skeleton shell around a main content block. */
const skeletonShell = (opts: {
  locale: Locale;
  canonical: LinkTarget | string;
  main: string;
}): string => {
  const { locale, canonical, main } = opts;
  const prefix = LOCALE_PREFIX[locale] || '';
  const homeHref = normalizeInternalPath(prefix || '/');
  const navHtml = linksFor(NAV_ROUTES, locale)
    .map((n) => `<a href="${escapeHtml(n.href)}">${escapeHtml(n.label)}</a>`)
    .join(' · ');
  // Visual handoff: the skeleton mirrors the live layout (dark top bar,
  // Mulish body text) so the switch to React is a calm swap, not a jump
  // from an unstyled document. The crawlable nav sits below main: same
  // links for crawlers and no-JS visitors, nothing loud above the fold.
  return `<div id="root"><div data-prerender="pr2" data-canonical="${escapeHtml(canonical)}" data-locale="${escapeHtml(locale)}" style="${SKELETON_PAGE_STYLE}">
  <header class="fixed top-0 left-0 right-0 z-50 lg:top-4 lg:left-1/2 lg:-translate-x-1/2 lg:max-w-[1440px] lg:w-[calc(100%-2rem)] bg-nav/85 backdrop-blur-xl lg:rounded-2xl h-14 lg:h-16" style="${SKELETON_HEADER_STYLE}">
    <a class="lg:ml-2" href="${escapeHtml(homeHref)}" style="font-family:'Source Serif 4',Georgia,${SKELETON_FONT};font-weight:700;font-size:1.375rem;letter-spacing:-0.01em;text-decoration:none;color:#fff">${wordmarkSvg('Bjorli') ?? 'Bjorli'}</a>
  </header>
  <main style="${canonical === 'home' ? '' : 'max-width:960px;margin:0 auto;padding:6rem 1.25rem 2rem'}">
${main}
  </main>
  <nav aria-label="Primary" style="max-width:960px;margin:0 auto;padding:2rem 1.25rem 3rem;font-size:0.95rem;line-height:1.8;color:#456">${navHtml}</nav>
</div></div>`;
};

const fallbackBodySkeleton = (opts: {
  locale: Locale;
  title: string;
  description: string;
  canonical: LinkTarget | string;
  lead: RouteLeadEntry | null;
}): string => {
  const { locale, title, description, canonical, lead } = opts;
  const h1 = lead?.h1 ?? title;
  const leadText = lead?.lead ?? description;
  const supportingHtml = lead?.supporting
    ? `\n    <p style="font-size:1.05rem;line-height:1.55;max-width:65ch;margin:0 0 1.5rem;color:#334">${escapeHtml(lead.supporting)}</p>`
    : '';
  const related = RELATED_LINKS[canonical as LinkTarget];
  const relatedItems = related ? linksFor(related, locale) : [];
  const relatedHtml = relatedItems.length
    ? `\n    <section style="margin:0 0 1.5rem">
      <h2 style="font-size:1.125rem;margin:0 0 0.5rem">${escapeHtml(RELATED_HEADING[locale])}</h2>
      <ul style="margin:0;padding-left:1.25rem;line-height:1.7">
        ${relatedItems.map((n) => `<li><a href="${escapeHtml(n.href)}">${escapeHtml(n.label)}</a></li>`).join('\n        ')}
      </ul>
    </section>`
    : '';
  return `    <h1 style="font-size:clamp(1.75rem,4vw,2.75rem);line-height:1.1;margin:0 0 1rem">${escapeHtml(h1)}</h1>
    <p style="font-size:1.125rem;line-height:1.55;max-width:65ch;margin:0 0 1.5rem;color:#334">${escapeHtml(leadText)}</p>${supportingHtml}${relatedHtml}`;
};

const campaignBlock = (locale: Locale): string => {
  const campaign = getActiveHomepageCampaign();
  if (!campaign) return '';
  const copy = campaign.copy[locale] ?? campaign.copy.no;
  const ctaActive = isCampaignCtaActive(campaign);
  const cta = ctaActive
    ? `\n    <p style="margin:1rem 0 0"><a href="${escapeHtml(campaign.ctaHref)}" style="display:inline-block;padding:0.75rem 1.25rem;background:#003b4b;color:#fff;text-decoration:none;border-radius:0.375rem">${escapeHtml(copy.ctaLabel)}</a></p>`
    : '';
  const onlineOnly = ctaActive ? `\n    <p style="font-size:0.95rem;color:#567;margin:0.75rem 0 0">${escapeHtml(copy.onlineOnly)}</p>` : '';
  return `\n    <section aria-label="${escapeHtml(copy.eyebrow)}" style="margin:2.5rem 0;padding:1.5rem;border:1px solid #003b4b33;border-radius:0.5rem;background:#fff">
      <p style="font-size:0.8rem;letter-spacing:0.12em;text-transform:uppercase;color:#003b4b;margin:0 0 0.5rem">${escapeHtml(copy.eyebrow)}</p>
      <h2 style="font-size:1.5rem;margin:0 0 0.5rem">${escapeHtml(copy.headline)}</h2>
      <p style="font-size:1rem;color:#334;margin:0 0 0.75rem">${escapeHtml(copy.period)}</p>
      <p style="line-height:1.6;max-width:65ch;color:#223;margin:0">${escapeHtml(copy.body)}</p>${cta}${onlineOnly}
    </section>`;
};

// The static version is a direct MP4 link; React replaces it with the
// accessible, click-to-play dialog. Both use the same locale-specific activation gate.
const guideLinkHtml = (locale: Locale, home = false): string => {
  if (!isGuideVisible(locale)) return '';
  const { copy, videoSrc, poster } = getGuide(locale);
  if (!home) return `<p class="mt-4"><a data-heiskort-guide href="${videoSrc}" class="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">${escapeHtml(copy.skiCenterLink)}</a></p>`;
  return `<a data-heiskort-guide href="${videoSrc}" class="${GUIDE_HOME_CARD_CLASS}">
    <img src="${poster}" alt="" width="540" height="960" decoding="async" class="${GUIDE_HOME_POSTER_CLASS}" />
    <span class="min-w-0 flex-1"><span class="block text-base font-semibold leading-tight">${escapeHtml(copy.homeLink)}</span><span class="mt-1 block text-sm text-snow/90">${escapeHtml(copy.homeDetail)}</span></span>
    <svg aria-hidden="true" class="h-8 w-8 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4V8Z"/></svg>
  </a>`;
};

const homeBodySkeleton = (locale: Locale): string => {
  const data = getHomepageData(locale);
  const christmas = publicOpeningSections(locale, osloToday()).find((section) => section.id === 'christmas');
  const christmasHtml = christmas ? `
    <section data-opening-section="christmas" aria-labelledby="home-christmas-hours" class="mx-auto mt-5 w-full max-w-4xl bg-card rounded-xl p-6 shadow-md border border-border">
      <h2 id="home-christmas-hours" class="font-display text-xl font-bold text-foreground leading-tight mb-3">${escapeHtml(christmas.title)}</h2>
      <ul class="space-y-2">${christmas.rows.map((r) => `<li class="text-foreground leading-relaxed${r.highlight ? ' rounded-lg bg-secondary/10 px-3 py-2' : ''}">${r.label ? `<strong>${escapeHtml(r.label)}:</strong> ` : ''}${escapeHtml(r.text)}</li>`).join('')}</ul>
    </section>` : '';
  const cards = data.planning.cards
    .map(
      (c) =>
        `    <li style="margin:0 0 0.75rem"><a href="${escapeHtml(c.external ? c.href : localizeHref(c.href, locale))}"${c.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(c.title)}</a> — ${escapeHtml(c.desc)}</li>`,
    )
    .join('\n');
  const proofPoints = data.intro.proofPoints
    ? `\n      <ul style="margin:0.75rem 0 0;padding-left:1.25rem;line-height:1.7">${data.intro.proofPoints.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`
    : '';
  const heroImg = homeHeroAssets();
  const heroPictureSplit = heroImg
    ? `<picture><img src="${heroImg.desktop}" alt="" fetchpriority="high" class="absolute inset-0 w-full h-full object-cover object-[44%_50%] md:object-[60%_45%]" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" /></picture>`
    : '';
  const shortcuts = PRACTICAL_SHORTCUTS.map(
    (s) => `<li><a href="${escapeHtml(localizeHref(s.href, locale))}" class="flex min-h-[56px] items-center gap-3 rounded-xl bg-card px-4 py-3 text-sm md:text-base font-semibold text-primary ring-1 ring-border">${escapeHtml(s.labels[locale] ?? s.labels.no)}</a></li>`,
  ).join('');
  const main = `    <div class="home-alpine">
    <section class="hero-bleed relative overflow-hidden bg-deep-navy flex flex-col min-h-[min(88svh,820px)] lg:min-h-[max(640px,min(80svh,820px))]">${heroPictureSplit}
      <div aria-hidden="true" class="absolute inset-0 home-hero-scrim"></div>
      <div class="relative z-10 mx-auto flex w-full flex-1 max-w-[1280px] flex-col justify-end lg:justify-center px-5 sm:px-6 md:px-10 lg:px-12 xl:px-14 pt-24 pb-8 md:pb-12 lg:pt-32 lg:pb-16">
        <div class="max-w-xl lg:max-w-[560px]">
          <p class="eyebrow eyebrow-on-image mb-4">${escapeHtml(data.hero.eyebrow)}</p>
          <h1 class="font-display text-[clamp(2.375rem,9vw,2.875rem)] md:text-[3.25rem] lg:text-[clamp(3.5rem,4.6vw,4.5rem)] font-bold text-snow mb-4 md:mb-5 leading-[1.04] text-on-image">${escapeHtml(data.hero.title)}</h1>
          <p class="text-snow text-base md:text-lg mb-6 md:mb-7 leading-relaxed text-on-image">${escapeHtml(data.hero.subtitle)}</p>
          <div class="flex flex-col sm:flex-row flex-wrap gap-3">
            <a href="${escapeHtml(data.hero.liftPassUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center h-12 px-7 rounded-full bg-cta text-cta-foreground font-semibold w-full sm:w-auto">${escapeHtml(data.hero.ctaLiftPass)}</a>
            <a href="${escapeHtml(localizeHref('/overnatting', locale))}" class="inline-flex items-center justify-center h-12 px-7 rounded-full border border-snow/40 text-snow font-semibold w-full sm:w-auto">${escapeHtml(data.hero.ctaStay)}</a>
          </div>
          ${guideLinkHtml(locale, true)}
        </div>
      </div>
    </section>
    <nav aria-label="${escapeHtml(PRACTICAL_SHORTCUTS_LABEL[locale] ?? PRACTICAL_SHORTCUTS_LABEL.no)}" class="bg-muted"><ul class="mx-auto grid max-w-[1280px] grid-cols-2 md:grid-cols-4 gap-2 md:gap-3 px-5 sm:px-6 md:px-10 py-4 md:py-5">${shortcuts}</ul></nav>
    ${christmasHtml}
    <div style="max-width:960px;margin:0 auto;padding:0 1.25rem">
    ${renderToStaticMarkup(createElement(FjordLink, { locale }))}
    <section style="margin:2.5rem 0">
      <h2 style="font-size:1.5rem;margin:0 0 0.25rem">${escapeHtml(data.intro.title)}</h2>
      <p style="font-size:1.05rem;line-height:1.6;max-width:65ch;color:#223;margin:0 0 1rem">${escapeHtml(data.intro.body)}</p>
      ${data.intro.statement && data.intro.statement !== data.intro.title ? `<p style="font-size:1.125rem;line-height:1.55;max-width:65ch;color:#003b4b;margin:0 0 0.75rem">${escapeHtml(data.intro.statement)}</p>` : ''}
      ${(data.intro.supportingText ?? '').split(/\n\s*\n/).filter((p) => p && p !== data.intro.body).map((p) => `<p style="line-height:1.6;max-width:65ch;color:#334;margin:0 0 0.75rem">${escapeHtml(p)}</p>`).join('')}${proofPoints}
    </section>
    <section style="margin:2.5rem 0">
      <h2 style="font-size:1.5rem;margin:0 0 0.25rem">${escapeHtml(data.planning.title)}</h2>
      <p style="line-height:1.6;max-width:65ch;color:#334;margin:0 0 1rem">${escapeHtml(data.planning.subtitle)}</p>
      <ul style="margin:0;padding-left:1.25rem;line-height:1.7">\n${cards}
      </ul>
    </section>
    <section style="margin:2.5rem 0">
      <p style="font-size:0.8rem;letter-spacing:0.12em;text-transform:uppercase;color:#003b4b;margin:0 0 0.5rem">${escapeHtml(data.skiCenter.eyebrow ?? '')}</p>
      <h2 style="font-size:1.5rem;margin:0 0 0.5rem">${escapeHtml(data.skiCenter.title)}</h2>
      <p style="line-height:1.6;max-width:65ch;color:#334;margin:0 0 1rem">${escapeHtml(data.skiCenter.body)}</p>
      <a href="${escapeHtml(localizeHref(data.skiCenter.href, locale))}" style="display:inline-block;padding:0.65rem 1rem;background:#003b4b;color:#fff;text-decoration:none;border-radius:0.375rem">${escapeHtml(data.skiCenter.cta)}</a>
    </section>
    <section style="margin:2.5rem 0">
      <p style="font-size:0.8rem;letter-spacing:0.12em;text-transform:uppercase;color:#003b4b;margin:0 0 0.5rem">${escapeHtml(data.accommodation.eyebrow ?? '')}</p>
      <h2 style="font-size:1.5rem;margin:0 0 0.5rem">${escapeHtml(data.accommodation.title)}</h2>
      <p style="line-height:1.6;max-width:65ch;color:#334;margin:0 0 1rem">${escapeHtml(data.accommodation.body)}</p>
      <a href="${escapeHtml(localizeHref(data.accommodation.href, locale))}" style="display:inline-block;padding:0.65rem 1rem;background:#003b4b;color:#fff;text-decoration:none;border-radius:0.375rem">${escapeHtml(data.accommodation.cta)}</a>
    </section>${campaignBlock(locale)}
    </div>
    </div>`;
  return skeletonShell({ locale, canonical: 'home', main });
};

const skiCenterBodySkeleton = (locale: Locale): string => {
  const data = getSkiCenterData(locale);
  const main = `    <h1 style="font-size:clamp(1.75rem,4vw,2.75rem);line-height:1.1;margin:0 0 1rem">${escapeHtml(data.title)}</h1>
    <p style="font-size:1.125rem;line-height:1.55;max-width:65ch;margin:0 0 1.5rem;color:#334">${escapeHtml(data.subtitle)}</p>
    <p style="line-height:1.6;max-width:65ch;color:#223;margin:0 0 1.5rem">${escapeHtml(data.description)}</p>
    ${alpineFactsHtml(locale)}
    ${renderToStaticMarkup(createElement(SeasonHistory, { locale }))}
    <section style="margin:0 0 2rem">
      <h2 style="font-size:1.25rem;margin:0 0 0.5rem">${escapeHtml(data.liftPass.heading)}</h2>
      <p style="line-height:1.6;max-width:65ch;color:#334;margin:0 0 1rem">${escapeHtml(data.liftPass.support)}</p>
      <a href="${escapeHtml(data.liftPass.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:0.65rem 1rem;background:#003b4b;color:#fff;text-decoration:none;border-radius:0.375rem">${escapeHtml(data.liftPass.cta)}</a>
      ${guideLinkHtml(locale)}
    </section>
    <section style="margin:0 0 2rem">
      <h2 style="font-size:1.25rem;margin:0 0 0.5rem">${escapeHtml(data.trailMap.caption)}</h2>
      <p style="line-height:1.6;max-width:65ch;color:#334;margin:0 0 0.75rem">${escapeHtml(data.trailMap.note)}</p>
      <a href="${escapeHtml(localizeHref('/loypekart', locale))}" style="display:inline-block;padding:0.65rem 1rem;background:transparent;color:#003b4b;border:1px solid #003b4b;text-decoration:none;border-radius:0.375rem">${escapeHtml(data.trailMap.ariaOpen)}</a>
    </section>
    <section style="margin:0 0 2rem">
      <h2 style="font-size:1.25rem;margin:0 0 0.5rem">${escapeHtml(data.salesTerms.heading)}</h2>
      <p style="line-height:1.6;max-width:65ch;color:#334;margin:0 0 1rem">${escapeHtml(data.salesTerms.lead)}</p>
      <a href="${escapeHtml(pathFor('salgsbetingelser', locale))}" style="display:inline-block;padding:0.65rem 1rem;background:transparent;color:#003b4b;border:1px solid #003b4b;text-decoration:none;border-radius:0.375rem">${escapeHtml(data.salesTerms.copy.trigger)}</a>
    </section>`;
  return skeletonShell({ locale, canonical: 'skisenter', main });
};

const subPageBodySkeleton = (slug: 'heiskort', locale: Locale): string => {
  const data = getSubPageData(locale, slug);
  const highlights = data.highlights
    .map((h) => `      <li style="margin:0 0 0.5rem"><strong>${escapeHtml(h.title)}</strong> — ${escapeHtml(h.desc)}</li>`)
    .join('\n');
  const ctas = data.ctas
    .map(
      (c) =>
        `      <a href="${escapeHtml(c.external ? c.href : localizeHref(c.href, locale))}"${c.external ? ' target="_blank" rel="noopener noreferrer"' : ''} style="display:inline-block;padding:0.65rem 1rem;margin:0 0.5rem 0.5rem 0;background:${c.variant === 'primary' ? '#003b4b;color:#fff' : 'transparent;color:#003b4b;border:1px solid #003b4b'};text-decoration:none;border-radius:0.375rem">${escapeHtml(c.label)}</a>`,
    )
    .join('\n');
  const faq = data.faq?.length
    ? `\n    <section style="margin:2rem 0 0">
      <h2 style="font-size:1.25rem;margin:0 0 0.75rem">FAQ</h2>
      ${data.faq.map((f) => `<details style="margin:0 0 0.75rem"><summary style="cursor:pointer;font-weight:600">${escapeHtml(f.q)}</summary><p style="line-height:1.6;max-width:65ch;color:#334;margin:0.5rem 0 0">${escapeHtml(f.a)}</p></details>`).join('\n      ')}
    </section>`
    : '';
  const main = `    <h1 style="font-size:clamp(1.75rem,4vw,2.75rem);line-height:1.1;margin:0 0 1rem">${escapeHtml(data.title)}</h1>
    <p style="font-size:1.125rem;line-height:1.55;max-width:65ch;margin:0 0 1.5rem;color:#334">${escapeHtml(data.intro)}</p>
    <p style="line-height:1.6;max-width:65ch;color:#223;margin:0 0 1.5rem">${escapeHtml(data.body)}</p>
    <ul style="margin:0 0 1.5rem;padding-left:1.25rem;line-height:1.7">\n${highlights}
    </ul>
    <div style="margin:0 0 1.5rem">\n${ctas}
    </div>${guideLinkHtml(locale)}${faq}`;
  return skeletonShell({ locale, canonical: slug, main });
};

const openingHoursBodySkeleton = (locale: Locale): string => {
  const data = getOpeningHoursData(locale);
  const pastLabel = openingHoursCopy(locale).past;
  const link = (l: { label: string; href: string }) => l.href.startsWith('/')
    ? `<a href="${escapeHtml(localizeHref(l.href, locale))}">${escapeHtml(l.label)}</a>`
    : `<a href="${escapeHtml(l.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a>`;
  const sectionHtml = (sec: (typeof data.sections)[number]) => `    <section data-opening-section="${sec.id}" style="margin:0 0 1.5rem">
      <h2 style="font-size:1.25rem;margin:0 0 0.5rem">${escapeHtml(sec.title)}${sec.past ? ` <small>(${escapeHtml(pastLabel)})</small>` : ''}</h2>
      <ul style="margin:0 0 0.5rem;padding-left:1.25rem;line-height:1.7">
${sec.rows.map((r) => `        <li>${r.label ? `<strong>${escapeHtml(r.label)}:</strong> ` : ''}${escapeHtml(r.text)}</li>`).join('\n')}
      </ul>${sec.notes.map((n) => `\n      <p style="margin:0 0 0.5rem;color:#334">${escapeHtml(n)}</p>`).join('')}${sec.links?.length ? `\n      <p style="margin:0">${sec.links.map(link).join(' · ')}</p>` : ''}
    </section>`;
  const hours = data.hours
    .map((h) => `      <li style="margin:0 0 0.5rem">${escapeHtml(h)}</li>`)
    .join('\n');
  const main = `    <h1 style="font-size:clamp(1.75rem,4vw,2.75rem);line-height:1.1;margin:0 0 1rem">${escapeHtml(data.title)}</h1>
    <p style="font-size:1.125rem;line-height:1.55;max-width:65ch;margin:0 0 1.5rem;color:#334">${escapeHtml(data.subtitle)}</p>
    <p style="line-height:1.6;max-width:65ch;color:#223;margin:0 0 1rem">${escapeHtml(data.statusNow)}</p>
${data.sections.filter((x) => x.id !== 'disclaimer').map(sectionHtml).join('\n')}
    <section data-fjellkafe-opening data-food-revision="${escapeHtml(getPublishedFoodSnapshot().revisionId)}" style="margin:0 0 1.5rem">
      <h2 style="font-size:1.25rem;margin:0 0 0.5rem">${escapeHtml(data.fjellkafe.title)}${data.fjellkafe.subtitle ? ` – ${escapeHtml(data.fjellkafe.subtitle)}` : ''}</h2>${data.fjellkafe.rows.length ? `
      <ul style="margin:0 0 0.5rem;padding-left:1.25rem;line-height:1.7">${data.fjellkafe.rows.map((r) => `<li><strong>${escapeHtml(r.label ?? '')}:</strong> ${escapeHtml(r.text)}</li>`).join('')}</ul>` : ''}${data.fjellkafe.text ? `
      <p style="margin:0">${escapeHtml(data.fjellkafe.text)}</p>` : ''}
     </section>
${data.foodVenues.map((venue) => `    <section data-food-opening="${escapeHtml(venue.title)}" style="margin:0 0 1.5rem">
      <h2 style="font-size:1.25rem;margin:0 0 0.5rem">${escapeHtml(venue.title)}</h2>
      ${venue.rows.length ? `<ul style="margin:0 0 0.5rem;padding-left:1.25rem;line-height:1.7">${venue.rows.map((r) => `<li><strong>${escapeHtml(r.label ?? '')}:</strong> ${escapeHtml(r.text)}</li>`).join('')}</ul>` : ''}
      ${venue.text ? `<p style="margin:0">${escapeHtml(venue.text)}</p>` : ''}
    </section>`).join('\n')}
    <ul style="margin:0 0 1.5rem;padding-left:1.25rem;line-height:1.7">\n${hours}
    </ul>
${data.sections.filter((x) => x.id === 'disclaimer').map(sectionHtml).join('\n')}`;
  return skeletonShell({ locale, canonical: 'apningstider', main });
};

/** Crawler-visible food content from the exact snapshot bundled into React. */
const fjellkafeHoursHtml = (locale: Locale): string => {
  const snapshot = getPublishedFoodSnapshot();
  const venue = venueFromSnapshot(snapshot, 'fjellkafe');
  const fk = fjellkafeView(snapshot, locale);
  const hours = foodOpeningDisplay(venue, locale, osloToday());
  // Same side-by-side table as the React page, including Heiskroa on overlapping dates.
  const table = foodHoursTable(snapshot, locale, osloToday());
  const hourRows = table.rows.length
    ? `\n      <h3 style="font-size:1.1rem;margin:1rem 0 0.5rem">${escapeHtml(OPENING_HOURS_HEADING[locale])}</h3>
      <div style="max-width:100%;overflow-x:auto"><table data-food-hours-table style="border-collapse:collapse;margin:0 0 0.75rem">
        <thead><tr><th scope="col"></th>${table.columns.map((c) => `<th scope="col" style="text-align:left;padding:0.25rem 0.75rem">${escapeHtml(c.name)}</th>`).join('')}</tr></thead>
        <tbody>${table.rows.map((r) => `<tr><th scope="row" style="text-align:left;padding:0.25rem 0.75rem 0.25rem 0">${escapeHtml(r.label)}</th>${r.cells.map((c) => `<td style="padding:0.25rem 0.75rem">${escapeHtml(c.text)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>`
    : '';
  const pizzas = fk.pizzas
    .map((p) => `<li><strong>${escapeHtml(p.name)}</strong> – ${escapeHtml(`${p.price} ${fk.currency}`)}<br>${escapeHtml(p.toppings)}</li>`)
    .join('');
  const tel = `<a href="${venue.phoneHref}">${escapeHtml(venue.phoneDisplay)}</a>`;
  const menuPdf = venue.menuPdf ? publicFoodSource(venue.menuPdf) : null;
  const otherVenues = snapshot.venues.filter((item) => item.slug !== 'fjellkafe' && item.visible).map((item) => {
    const display = foodOpeningDisplay(item, locale, osloToday());
    const translated = item.translations[locale] ?? item.translations.no;
    const menu = item.menu.filter((entry) => entry.visible).sort((a, b) => a.position - b.position);
    if (!display.text && !display.rows.length && !translated.description && !menu.length) return '';
    return `\n    <section data-food-opening="${escapeHtml(display.title)}" style="margin:2rem 0 0">
      <h2 style="font-size:1.35rem;margin:0 0 0.5rem">${escapeHtml(display.title)}</h2>
      ${translated.description ? `<p>${escapeHtml(translated.description)}</p>` : ''}
      ${display.text ? `<p>${escapeHtml(display.text)}</p>` : ''}
      ${display.rows.length ? `<ul>${display.rows.map((r) => `<li><strong>${escapeHtml(r.label ?? '')}:</strong> ${escapeHtml(r.text)}</li>`).join('')}</ul>` : ''}
      ${menu.length ? `<ul data-food-menu="${escapeHtml(item.slug)}">${menu.map((entry) => `<li><strong>${escapeHtml(entry.translations[locale]?.name || entry.translations.no.name)}</strong> – ${escapeHtml(formatFoodPrice(locale, entry.priceNok))}<br>${escapeHtml(entry.translations[locale]?.description || entry.translations.no.description)}</li>`).join('')}</ul>` : ''}
      ${item.menuPdf ? `<p><a href="${escapeHtml(publicFoodSource(item.menuPdf))}" type="application/pdf">${escapeHtml(fk.ctaMenu)}</a></p>` : ''}
    </section>`;
  }).join('');
  return `\n    <section id="fjellkafe" data-fjellkafe-hours data-food-revision="${escapeHtml(snapshot.revisionId)}" style="margin:2rem 0 0">
      <h2 style="font-size:1.35rem;margin:0 0 0.5rem">${escapeHtml(fk.heading)}</h2>
      <p style="line-height:1.6;max-width:65ch;margin:0 0 0.75rem">${escapeHtml(fk.lede)} ${escapeHtml(fk.body)}</p>
      <p style="line-height:1.6;max-width:65ch;margin:0 0 0.75rem">${escapeHtml(`${fk.servingLabel}: ${fk.servingValue}.`)} ${escapeHtml(fk.takeawayLabel)}: ${tel}</p>
      ${hours.text ? `<p style="line-height:1.6;max-width:65ch;margin:0">${escapeHtml(hours.text)}</p>` : ''}${hourRows}
      <h3 style="font-size:1.1rem;margin:1rem 0 0.5rem">${escapeHtml(fk.menuHeading)}</h3>
      <p style="line-height:1.6;max-width:65ch;margin:0 0 0.5rem">${escapeHtml(fk.menuIntro)}</p>
      <ul style="margin:0 0 0.75rem;padding-left:1.25rem;line-height:1.7">${pizzas}</ul>
      <p style="line-height:1.6;max-width:65ch;margin:0 0 0.5rem">${escapeHtml(`${fk.glutenNote} ${fk.menuMore}`)}</p>
      ${menuPdf ? `<p style="margin:0 0 1rem"><a href="${escapeHtml(menuPdf)}" type="application/pdf">${escapeHtml(fk.ctaMenu)}</a> (${escapeHtml(fk.menuFileNote)})</p>` : ''}
      <h3 style="font-size:1.1rem;margin:1rem 0 0.5rem">${escapeHtml(fk.eventsHeading)}</h3>
      <p style="line-height:1.6;max-width:65ch;margin:0 0 0.5rem">${escapeHtml(fk.eventsBody)} ${escapeHtml(fk.eventsOccasions)}</p>
      <p style="margin:0">${escapeHtml(fk.eventsCta)}: ${tel}</p>
    </section>${otherVenues}`;
};

const skiSchoolBodySkeleton = (locale: Locale): string => {
  const data = getSkiSchoolData(locale);
  const offerings = data.offerings
    .map((o) => `      <li style="margin:0 0 0.5rem">${escapeHtml(o)}</li>`)
    .join('\n');
  const main = `    <h1 style="font-size:clamp(1.75rem,4vw,2.75rem);line-height:1.1;margin:0 0 1rem">${escapeHtml(data.title)}</h1>
    <p style="font-size:1.125rem;line-height:1.55;max-width:65ch;margin:0 0 1.5rem;color:#334">${escapeHtml(data.subtitle)}</p>
    <p style="line-height:1.6;max-width:65ch;color:#223;margin:0 0 1.5rem">${escapeHtml(data.description)}</p>
    <ul style="margin:0 0 1.5rem;padding-left:1.25rem;line-height:1.7">\n${offerings}
    </ul>
    <a href="mailto:${escapeHtml(data.contactEmail)}" style="display:inline-block;padding:0.65rem 1rem;background:#003b4b;color:#fff;text-decoration:none;border-radius:0.375rem">${escapeHtml(data.contactLabel)}: ${escapeHtml(data.contactEmail)}</a>`;
  return skeletonShell({ locale, canonical: 'skiskole', main });
};

/** Body skeleton (semantic, crawler-visible). Replaced by React on hydrate. */
const bodySkeleton = (opts: {
  locale: Locale;
  title: string;
  description: string;
  /** Skeleton key used for nav/related links only — not an SEO canonical. */
  canonical: LinkTarget | string;
  lead: RouteLeadEntry | null;
}): string => {
  const { locale, title, description, canonical, lead } = opts;
  if (canonical === 'home') return homeBodySkeleton(locale);
  if (canonical === 'vinter') return skeletonShell({ locale, canonical, main: fallbackBodySkeleton({ locale, title, description, canonical, lead }) + guideLinkHtml(locale) + renderToStaticMarkup(createElement(FjordLink, { locale })) });
  if (canonical === 'reisen-hit') return skeletonShell({ locale, canonical, main: fallbackBodySkeleton({ locale, title, description, canonical, lead }) + renderToStaticMarkup(createElement(TrainGuide, { locale })) + renderToStaticMarkup(createElement(FjordLink, { locale })) });
  if (canonical === 'familie') return skeletonShell({ locale, canonical, main: fallbackBodySkeleton({ locale, title, description, canonical, lead }) + renderToStaticMarkup(createElement(FamilyBudget, { locale })) + renderToStaticMarkup(createElement(FjordLink, { locale })) });
  if (canonical === 'skisenter') return skiCenterBodySkeleton(locale);
  if (canonical === 'heiskort') return subPageBodySkeleton('heiskort', locale);
  if (canonical === 'apningstider') return openingHoursBodySkeleton(locale);
  if (canonical === 'skiskole') return skiSchoolBodySkeleton(locale);
  if (canonical === 'langrenn') return skeletonShell({ locale, canonical, main: nordicPageHtml(locale) });
  if (canonical === 'loypekart') return skeletonShell({ locale, canonical, main: trailMapPageHtml(locale, builtAssetUrl('/src/assets/bjorli-skisenter-loypekart-vinter.jpg')) });
  return skeletonShell({
    locale,
    canonical,
    main: fallbackBodySkeleton({ locale, title, description, canonical, lead }) + (canonical === 'vaer-og-webkamera'
      ? weatherNordicHtml(locale) + `<section data-trail-list class="bjorli-trails mt-10 text-left text-foreground"><h2 class="font-display text-2xl font-bold mb-4">${escapeHtml(TRAIL_COPY[locale].title)}</h2><ul class="space-y-3">${TRAILS.map(t => `<li id="${trailId(t.name)}" class="rounded-lg border border-border bg-card p-4 scroll-mt-32"><h3 class="font-body text-lg font-semibold">${escapeHtml(t.name)}</h3><p class="text-sm text-muted-foreground">${escapeHtml(trailSummary(t, locale))}</p></li>`).join('')}</ul><p class="mt-4 text-sm text-muted-foreground">${escapeHtml(TRAIL_COPY[locale].source)}</p></section>`
      : canonical === 'mat-og-drikke' || canonical === 'fjellkafe' ? fjellkafeHoursHtml(locale) : ''),
  });
};

/**
 * Serialize a JSON-LD block for the static head. Escapes "<" as unicode
 * u003c so content can never close the script tag early. The homepage
 * TouristDestination reuses id="jsonld-org" so the runtime SEOHead takes
 * over the same element on hydration instead of appending a duplicate.
 */
const jsonLdScript = (data: Record<string, unknown>, id?: string): string =>
  `<script type="application/ld+json"${id ? ` id="${id}"` : ''} data-prerender-schema="1">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/** Extract the Vite bundle <script> + preload <link>s from dist/index.html. */
const readBaseTemplate = (): { scripts: string; preloads: string } => {
  const p = resolve(DIST, 'index.html');
  if (!existsSync(p)) {
    throw new Error(
      `[prerender] dist/index.html not found. Run \`vite build\` before prerender.`,
    );
  }
  const html = readFileSync(p, 'utf8');
  // Grab all module scripts + modulepreload/preload/stylesheet <link>s that
  // Vite injected. We keep them verbatim so hashed asset names match.
  const scripts = Array.from(html.matchAll(/<script\b[^>]*type="module"[^>]*><\/script>/g))
    .map((m) => m[0])
    .join('\n    ');
  const preloads = Array.from(
    html.matchAll(/<link\b[^>]*rel="(?:modulepreload|preload|stylesheet)"[^>]*>/g),
  )
    .map((m) => m[0])
    .join('\n    ');
  if (!scripts) {
    throw new Error('[prerender] Could not find module script tag in dist/index.html');
  }
  return { scripts, preloads };
};

interface RouteOutput {
  filePath: string; // relative to dist
  html: string;
  locale: Locale;
  /** Grouping key for the build log — canonical route or standalone key. */
  canonical: string;
  title: string;
}

/**
 * Shared head+body document template. Used by the per-locale canonical
 * routes and by the standalone pages (handel, tafjordfjella, the EN-only
 * ski-holiday landing) so every prerendered file has identical structure.
 */
const buildHtmlDocument = (o: {
  htmlLang: string;
  title: string;
  description: string;
  href: string;
  hreflangTags: string;
  ogLocale: string;
  ogAlternates: string;
  ogImage: string;
  jsonLdTags: string;
  bodyHtml: string;
  /** og:type — 'website' for hubs, 'article' for editorial detail pages. */
  ogType?: string;
  /** Explicit robots directive. Omitted = default indexable behaviour. */
  robots?: string;
  base: { scripts: string; preloads: string };
  /** Route-specific <head> additions (e.g. the homepage hero preload). */
  extraHead?: string;
}): string => `<!doctype html>
<html lang="${escapeHtml(o.htmlLang)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(o.title)}</title>
    <meta name="description" content="${escapeHtml(o.description)}" />
    <meta name="author" content="Destinasjon Bjorli" />
    <meta name="theme-color" content="#001d28" />
    <link rel="canonical" href="${escapeHtml(o.href)}" />
    ${o.robots ? `<meta name="robots" content="${escapeHtml(o.robots)}" />` : ''}
    ${o.hreflangTags}
    <meta property="og:title" content="${escapeHtml(o.title)}" />
    <meta property="og:description" content="${escapeHtml(o.description)}" />
    <meta property="og:type" content="${escapeHtml(o.ogType ?? 'website')}" />
    <meta property="og:site_name" content="Bjorli" />
    <meta property="og:url" content="${escapeHtml(o.href)}" />
    <meta property="og:locale" content="${escapeHtml(o.ogLocale)}" />
    ${o.ogAlternates}
    <meta property="og:image" content="${escapeHtml(o.ogImage)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(o.title)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(o.title)}" />
    <meta name="twitter:description" content="${escapeHtml(o.description)}" />
    <meta name="twitter:image" content="${escapeHtml(o.ogImage)}" />
    <meta name="twitter:site" content="@bjorli" />
    <link rel="sitemap" type="application/xml" href="/sitemap.xml" />
    <link rel="icon" type="image/jpeg" href="/favicon.jpeg" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.jpeg" />
    <link rel="manifest" href="/manifest.json" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <!-- Ahrefs Web Analytics — mirrors index.html so prerendered pages load it too. -->
    <script src="https://analytics.ahrefs.com/analytics.js" data-key="4twwdoaL3CcwkMmkU6sfWQ" async></script>
    ${o.jsonLdTags}
    ${o.base.preloads}
    ${o.extraHead ?? ''}
  </head>
  <body>
    ${o.bodyHtml}
    ${o.base.scripts}
  </body>
</html>
`;

/** `/sommer/tafjordfjella` and its localized siblings (parent slug translated). */
const tafjordfjellaPath = (locale: Locale): string => {
  const prefix = LOCALE_PREFIX[locale] || '';
  return `${prefix}/${slugForCanonical('sommer', locale)}/tafjordfjella`;
};

/**
 * A page rendered outside the (canonical route x locale) matrix: NO-only
 * /handel, the Tafjordfjella family, and the EN-only ski-holiday landing.
 */
interface StandaloneSpec {
  /** Path with leading slash, no trailing slash — e.g. `/en/summer/tafjordfjella`. */
  path: string;
  locale: Locale;
  seo: RouteSeoEntry;
  /** Canonical (NO) path used for the OG image + lead lookups. */
  seoLookupPath: string;
  /**
   * Registry key for the crawler-visible H1/lead. Defaults to
   * `seoLookupPath`; set explicitly when the OG-image lookup points at a
   * different (parent) route, so the page never borrows that route's lead.
   */
  leadKey?: string;
  hreflangs: HreflangAlt[];
  /** Skeleton nav/related key. */
  skeletonKey: LinkTarget | string;
  /** Grouping key for the build log. */
  groupKey: string;
}

const renderStandalone = (
  spec: StandaloneSpec,
  base: { scripts: string; preloads: string },
): RouteOutput => {
  const { locale, seo } = spec;
  const href = absoluteUrl(spec.path, ORIGIN);
  const hreflangTags = spec.hreflangs
    .map(
      (a) =>
        `<link rel="alternate" hreflang="${escapeHtml(a.hreflang)}" href="${escapeHtml(a.href)}" />`,
    )
    .join('\n    ');
  // Only advertise og:locale:alternate for locales this page actually has.
  const ogAlternates = spec.hreflangs
    .filter((a) => a.hreflang !== 'x-default')
    .map((a) => LOCALES.find((l) => LOCALE_LABELS[l].htmlLang === a.hreflang))
    .filter((l): l is Locale => !!l && l !== locale)
    .map(
      (l) =>
        `<meta property="og:locale:alternate" content="${escapeHtml(LOCALE_LABELS[l].ogLocale)}" />`,
    )
    .join('\n    ');
  const jsonLdTags = jsonLdScript(
    buildWebPage({
      url: href,
      name: seo.title,
      description: seo.description,
      inLanguage: LOCALE_LABELS[locale].bcp47,
    }),
  );
  const html = buildHtmlDocument({
    htmlLang: LOCALE_LABELS[locale].htmlLang,
    title: seo.title,
    description: seo.description,
    href,
    hreflangTags,
    ogLocale: LOCALE_LABELS[locale].ogLocale,
    ogAlternates,
    ogImage: ORIGIN + ogImageForCanonicalPath(spec.seoLookupPath),
    jsonLdTags,
    bodyHtml: bodySkeleton({
      locale,
      title: seo.title,
      description: seo.description,
      canonical: spec.skeletonKey,
      // Exact lookup only: standalone pages must never inherit the parent
      // route's H1/lead (that is what made them look like the hub page).
      lead: ROUTE_LEADS[(spec.leadKey ?? spec.seoLookupPath).replace(/^\//, '')]?.[locale] ?? null,
    }),
    base,
  });
  return {
    filePath: `${spec.path.replace(/^\//, '')}/index.html`,
    html,
    locale,
    canonical: spec.groupKey,
    title: seo.title,
  };
};

const renderRoute = (
  canonical: CanonicalRoute,
  locale: Locale,
  base: { scripts: string; preloads: string },
): RouteOutput | null => {
  const seo = seoForCanonicalPath(
    canonical === 'home' ? '/' : '/' + canonical,
    locale,
  );
  if (!seo) return null;

  const href = buildHref(locale, canonical);
  const hreflangs = buildHreflangs(canonical);
  const htmlLang = LOCALE_LABELS[locale].htmlLang;
  const ogLocale = LOCALE_LABELS[locale].ogLocale;
  const ogImage =
    ORIGIN + ogImageForCanonicalPath(canonical === 'home' ? '/' : '/' + canonical);
  const lead = leadForCanonicalPath(canonical === 'home' ? '/' : '/' + canonical, locale);

  // Static JSON-LD comes from the SAME builder the runtime uses
  // (src/lib/seo/routeSchema.ts), with the same stable script ids — so a
  // direct request and a client-side navigation yield identical nodes.
  const jsonLdTags = buildRouteSchemas({
    canonical,
    locale,
    url: href,
    title: seo.title,
    description: seo.description,
    inLanguage: LOCALE_LABELS[locale].bcp47,
  })
    .map((s) => jsonLdScript(s.data, s.id))
    .join('\n    ');

  const hreflangTags = hreflangs
    .map(
      (a) =>
        `<link rel="alternate" hreflang="${escapeHtml(a.hreflang)}" href="${escapeHtml(a.href)}" />`,
    )
    .join('\n    ');

  const ogAlternates = LOCALES.filter((l) => l !== locale)
    .map(
      (l) =>
        `<meta property="og:locale:alternate" content="${escapeHtml(LOCALE_LABELS[l].ogLocale)}" />`,
    )
    .join('\n    ');

  const head = buildHtmlDocument({
    htmlLang,
    title: seo.title,
    description: seo.description,
    href,
    hreflangTags,
    ogLocale,
    ogAlternates,
    ogImage,
    jsonLdTags,
    bodyHtml: bodySkeleton({
      locale,
      title: seo.title,
      description: seo.description,
      canonical,
      lead,
    }),
    base,
    extraHead: canonical === 'home' ? homeHeroPreloads() : undefined,
  });

  // File path: dist/<locale-prefix>/<slug>/index.html
  //   / -> dist/index.html
  //   /en -> dist/en/index.html
  //   /en/summer -> dist/en/summer/index.html
  const prefix = LOCALE_PREFIX[locale];
  let relPath: string;
  if (canonical === 'home') {
    relPath = prefix ? `${prefix.replace(/^\//, '')}/index.html` : 'index.html';
  } else {
    const slug = slugForCanonical(canonical, locale);
    const prefixPart = prefix ? prefix.replace(/^\//, '') + '/' : '';
    relPath = `${prefixPart}${slug}/index.html`;
  }

  return { filePath: relPath, html: head, locale, canonical, title: seo.title };
};


/* ── Detail pages (news / tips / events / activities) ─────────────────── */

/** Localized heading for the "more from this section" link block. */
const MORE_HEADING: Record<DetailKind, Record<Locale, string>> = {
  news: { no: 'Flere nyheter', en: 'More news', de: 'Weitere Neuigkeiten', nl: 'Meer nieuws', da: 'Flere nyheder', sv: 'Fler nyheter' },
  tips: { no: 'Flere tips', en: 'More tips', de: 'Weitere Tipps', nl: 'Meer tips', da: 'Flere tips', sv: 'Fler tips' },
  events: { no: 'Flere arrangementer', en: 'More events', de: 'Weitere Veranstaltungen', nl: 'Meer evenementen', da: 'Flere arrangementer', sv: 'Fler evenemang' },
  activities: { no: 'Flere aktiviteter', en: 'More activities', de: 'Weitere Aktivitäten', nl: 'Meer activiteiten', da: 'Flere aktiviteter', sv: 'Fler aktiviteter' },
};

/** Discreet "finished" marker on archived event pages. */
const ENDED_LABEL: Record<Locale, string> = {
  no: 'Avsluttet', en: 'Ended', de: 'Beendet', nl: 'Afgelopen', da: 'Afsluttet', sv: 'Avslutat',
};

/** Labels for submitted-event action links (same texts as the app). */
const ACTION_LABELS: Record<'ticket' | 'registration' | 'website', Record<Locale, string>> = {
  ticket: { no: 'Kjøp billett', en: 'Buy tickets', de: 'Tickets kaufen', nl: 'Tickets kopen', da: 'Køb billet', sv: 'Köp biljett' },
  registration: { no: 'Påmelding', en: 'Register', de: 'Anmeldung', nl: 'Aanmelden', da: 'Tilmelding', sv: 'Anmälan' },
  website: { no: 'Besøk nettsted', en: 'Visit website', de: 'Website besuchen', nl: 'Website bezoeken', da: 'Besøg hjemmeside', sv: 'Besök webbplats' },
};

/** Crawler-visible body for a detail page: H1, meta line, full safe body. */
const detailBodySkeleton = (opts: {
  locale: Locale;
  kind: DetailKind;
  entry: SnapshotEntry;
  hubHref: string;
  hubLabel: string;
  siblings: { label: string; href: string }[];
}): string => {
  const { locale, kind, entry, hubHref, hubLabel, siblings } = opts;
  const prefix = LOCALE_PREFIX[locale] || '';
  const homeHref = normalizeInternalPath(prefix || '/');
  const navHtml = linksFor(NAV_ROUTES, locale)
    .map((n) => `<a href="${escapeHtml(n.href)}">${escapeHtml(n.label)}</a>`)
    .join(' · ');

  const metaBits: string[] = [];
  const cats = entry.categories?.length ? entry.categories : entry.category ? [entry.category] : [];
  if (cats.length) metaBits.push(kind === 'events' ? cats.map((c) => formatEventCategory(c, locale)).join(', ') : cats.join(', '));
  const dateLabel = entry.startsAt ?? entry.publishedAt;
  if ((kind === 'news' || kind === 'events') && dateLabel) metaBits.push(dateLabel);
  if (entry.archived) metaBits.push(ENDED_LABEL[locale]);
  const metaHtml = metaBits.length
    ? `\n    <p style="font-size:0.95rem;color:#567;margin:0 0 1rem">${escapeHtml(metaBits.join(' · '))}</p>`
    : '';

  const intro = (entry.intro ?? '').trim();
  const introHtml = intro
    ? `\n    <p style="font-size:1.125rem;line-height:1.55;max-width:65ch;margin:0 0 1.25rem;color:#334">${escapeHtml(intro)}</p>`
    : '';

  // Full safe body text (capped at 600 words in bodyText); paragraph breaks
  // are preserved so crawlers see real content, not a one-line excerpt.
  const rawBody = (entry.body ?? '').trim();
  const full = bodyText(entry);
  const pStyle = 'line-height:1.6;max-width:65ch;margin:0 0 1rem;color:#223';
  const bodyHtml = rawBody && rawBody !== intro && hasRichMarkup(rawBody)
    ? parseRichText(rawBody)
        .map((b) => {
          if (b.type === 'img') {
            const img = entry.bodyImages?.[b.key];
            if (!img) return '';
            const dims = img.width && img.height ? ` width="${img.width}" height="${img.height}"` : '';
            return `\n      <figure style="margin:1.5rem 0"><img src="${escapeHtml(builtAssetUrl(img.url))}" alt="${escapeHtml(b.alt || img.alt || '')}"${dims} style="display:block;max-width:100%;height:auto;max-height:85vh;object-fit:contain;margin:0 auto;border-radius:0.375rem" loading="lazy" /></figure>`;
          }
          const inner = b.inlines
            .map((i) => (i.href
              ? isExternalHref(i.href)
                ? `<a href="${escapeHtml(i.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(i.text)}</a>`
                : `<a href="${escapeHtml(localizeHref(i.href, locale))}">${escapeHtml(i.text)}</a>`
              : escapeHtml(i.text)))
            .join('');
          return b.type === 'h2'
            ? `\n      <h2 style="font-size:1.35rem;margin:1.75rem 0 0.75rem">${inner}</h2>`
            : `\n      <p style="${pStyle}">${inner}</p>`;
        })
        .join('')
    : full && full !== intro
      ? full
          .split(/\n{2,}/)
          .map((p) => `\n      <p style="${pStyle}">${escapeHtml(p.trim())}</p>`)
          .join('')
      : '';

  const siblingsHtml = siblings.length
    ? `\n    <section style="margin:2rem 0 1.5rem">
      <h2 style="font-size:1.125rem;margin:0 0 0.5rem">${escapeHtml(MORE_HEADING[kind][locale])}</h2>
      <ul style="margin:0;padding-left:1.25rem;line-height:1.7">
        ${siblings.map((s) => `<li><a href="${escapeHtml(s.href)}">${escapeHtml(s.label)}</a></li>`).join('\n        ')}
      </ul>
    </section>`
    : '';

  const ctaHtml = entry.ctaLabel && entry.ctaHref
    ? `\n    <p style="margin:1.25rem 0 0"><a href="${escapeHtml(entry.ctaHref)}"${entry.ctaHref.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''} style="display:inline-block;padding:0.65rem 1rem;background:#003b4b;color:#fff;text-decoration:none;border-radius:0.375rem">${escapeHtml(entry.ctaLabel)}</a></p>`
    : '';

  // Submitted events: action links in priority order; the first is styled as
  // the primary button. Hrefs were validated as http(s) during export.
  const actionsHtml = entry.actions?.length
    ? `\n    <p style="margin:1.25rem 0 0;display:flex;flex-wrap:wrap;gap:0.5rem">${entry.actions
        .filter((a) => /^https?:\/\//i.test(a.href) && a.kind in ACTION_LABELS)
        .map((a, i) => `<a href="${escapeHtml(a.href)}" target="_blank" rel="noopener noreferrer nofollow" data-event-action="${a.kind}" style="display:inline-block;padding:0.65rem 1rem;text-decoration:none;border-radius:9999px;${i === 0 ? 'background:#003b4b;color:#fff' : 'border:1px solid #003b4b;color:#003b4b'}">${escapeHtml(ACTION_LABELS[a.kind][locale])}</a>`)
        .join('')}</p>`
    : '';

  const imageHtml = entry.image
    ? `\n    <figure style="margin:1.5rem 0 0"><img src="${escapeHtml(builtAssetUrl(entry.image))}" alt="${escapeHtml(entry.title)}" style="max-width:100%;height:auto;border-radius:0.375rem" loading="lazy" /></figure>`
    : '';

  return `<div id="root"><div data-prerender="detail" data-kind="${escapeHtml(kind)}" data-canonical="${escapeHtml(entry.slug)}" data-locale="${escapeHtml(locale)}" style="min-height:100vh;padding:2rem 1.25rem;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0a2540;background:#f7f6f2">
  <header style="max-width:960px;margin:0 auto 2rem">
    <a href="${escapeHtml(homeHref)}" style="font-weight:700;font-size:1.125rem;text-decoration:none;color:inherit">Bjorli</a>
    <nav aria-label="Primary" style="font-size:0.95rem;color:#456;margin-top:0.5rem">${navHtml}</nav>
  </header>
  <main style="max-width:960px;margin:0 auto">
    <nav aria-label="Breadcrumb" style="font-size:0.9rem;color:#567;margin:0 0 1rem"><a href="${escapeHtml(homeHref)}">Bjorli</a> › <a href="${escapeHtml(hubHref)}">${escapeHtml(hubLabel)}</a></nav>
    <article>
      <h1 style="font-size:clamp(1.6rem,3.5vw,2.4rem);line-height:1.15;margin:0 0 0.75rem">${escapeHtml(entry.title)}</h1>${metaHtml}${introHtml}${bodyHtml}${ctaHtml}${actionsHtml}${imageHtml}
    ${kind === 'tips' ? renderToStaticMarkup(createElement(PlanningTipExtra, { locale, id: entry.id })) : ''}
    </article>${siblingsHtml}
    <p style="margin:1.5rem 0 0"><a href="${escapeHtml(hubHref)}">${escapeHtml(hubLabel)}</a></p>
  </main>
</div></div>`;
};

/** JSON-LD for a detail entry. Event only when a real ISO start date exists. */
const detailJsonLd = (
  kind: DetailKind,
  entry: SnapshotEntry,
  locale: Locale,
  url: string,
): Record<string, unknown> => {
  const description = entry.seoDescription ?? entry.intro ?? '';
  const isEvent = kind === 'events' && isIsoDate(entry.startsAt);
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': isEvent ? 'Event' : kind === 'news' ? 'NewsArticle' : 'Article',
    headline: entry.title,
    name: entry.title,
    description,
    inLanguage: LOCALE_LABELS[locale].bcp47,
    url,
  };
  if (isIsoDate(entry.publishedAt)) base.datePublished = entry.publishedAt;
  if (isIsoDate(entry.updatedAt)) base.dateModified = entry.updatedAt;
  if (isEvent) {
    base.startDate = entry.startsAt;
    if (isIsoDate(entry.endsAt)) base.endDate = entry.endsAt;
    base.eventStatus = 'https://schema.org/EventScheduled';
    base.eventAttendanceMode = 'https://schema.org/OfflineEventAttendanceMode';
    base.location = {
      '@type': 'Place',
      name: entry.location ?? 'Bjorli',
      address: { '@type': 'PostalAddress', addressLocality: 'Bjorli', addressCountry: 'NO' },
    };
  } else {
    // One business identity across the site — the full node is emitted
    // alongside this article as `jsonld-ski-resort`.
    base.author = businessRef();
    base.publisher = businessRef();
  }
  return base;
};

/**
 * Render one detail page. `translations` maps every locale that has this
 * entry to its localized path, so hreflang is emitted only where a real
 * translation exists.
 */
const renderDetail = (opts: {
  kind: DetailKind;
  locale: Locale;
  entry: SnapshotEntry;
  translations: Partial<Record<Locale, string>>;
  siblings: { label: string; href: string }[];
  base: { scripts: string; preloads: string };
}): RouteOutput => {
  const { kind, locale, entry, translations, siblings, base } = opts;
  const path = detailPath(kind, locale, entry.slug);
  const href = absoluteUrl(path, ORIGIN);
  const hubRoute = KIND_ROUTE[kind];
  const hubHref = hrefForTarget(hubRoute, locale);
  const hubLabel = PAGE_LABELS[locale][hubRoute] ?? String(hubRoute);

  const title = entry.seoTitle ?? entry.title;
  const description = entry.seoDescription ?? entry.intro ?? title;

  const xDefaultPath = translations.en ?? translations.no;
  const hreflangTags = [
    ...(Object.entries(translations) as [Locale, string][]).map(
      ([loc, p]) =>
        `<link rel="alternate" hreflang="${escapeHtml(LOCALE_LABELS[loc].htmlLang)}" href="${escapeHtml(absoluteUrl(p, ORIGIN))}" />`,
    ),
    ...(xDefaultPath
      ? [`<link rel="alternate" hreflang="x-default" href="${escapeHtml(absoluteUrl(xDefaultPath, ORIGIN))}" />`]
      : []),
  ].join('\n    ');

  const ogAlternates = (Object.keys(translations) as Locale[])
    .filter((l) => l !== locale)
    .map((l) => `<meta property="og:locale:alternate" content="${escapeHtml(LOCALE_LABELS[l].ogLocale)}" />`)
    .join('\n    ');

  const html = buildHtmlDocument({
    htmlLang: LOCALE_LABELS[locale].htmlLang,
    title,
    description,
    href,
    hreflangTags,
    ogLocale: LOCALE_LABELS[locale].ogLocale,
    ogAlternates,
    // Preserve explicit stable CMS sharing images; bundled heroes keep the section fallback.
    ogImage: entry.ogImage ?? ORIGIN + ogImageForCanonicalPath('/' + hubRoute),
    jsonLdTags: (() => {
      const routeLd = detailJsonLd(kind, entry, locale, href);
      const tags = [jsonLdScript(routeLd, SCHEMA_IDS.webPage)];
      // Articles reference the business as publisher — emit the full node once.
      if (routeLd.publisher) {
        tags.push(jsonLdScript(buildBusinessLd(locale), SCHEMA_IDS.skiResort));
      }
      return tags.join('\n    ');
    })(),
    ogType: kind === 'events' ? 'website' : 'article',
    // Finished events stay online and linked, but out of the index.
    robots: entry.archived ? 'noindex, follow' : undefined,
    bodyHtml: detailBodySkeleton({ locale, kind, entry, hubHref, hubLabel, siblings }),
    base,
  });

  return {
    filePath: `${path.replace(/^\//, '').replace(/\/$/, '')}/index.html`,
    html,
    locale,
    canonical: `${kind}/:slug`,
    title,
  };
};

/** Prerender every editorial detail entry in the CMS snapshot. */
const renderDetailPages = (base: { scripts: string; preloads: string }): RouteOutput[] => {
  const snapshot = loadSnapshot();
  if (!snapshot) {
    throw new Error(
      '[prerender] .cache/cms-content.json not found — run `tsx scripts/export-cms-content.ts` first.',
    );
  }
  const out: RouteOutput[] = [];
  for (const kind of DETAIL_KINDS) {
    const groups = buildTranslationGroups(snapshot, kind);
    for (const group of groups) {
      const translations: Partial<Record<Locale, string>> = {};
      for (const [loc, entry] of Object.entries(group.byLocale) as [Locale, SnapshotEntry][]) {
        translations[loc] = detailPath(kind, loc, entry.slug);
      }
      for (const [locale, entry] of Object.entries(group.byLocale) as [Locale, SnapshotEntry][]) {
        const siblings = (snapshot[kind][locale] ?? [])
          .filter((e) => e.slug !== entry.slug)
          .slice(0, 3)
          .map((e) => ({ label: e.title, href: detailPath(kind, locale, e.slug) }));
        out.push(renderDetail({ kind, locale, entry, translations, siblings, base }));
      }
    }
  }
  return out;
};

/**
 * Event archive hubs (one per locale).
 *
 * Linked from the events listing and prerendered so crawlers and readers can
 * reach finished events, but `noindex, follow` and absent from the sitemap.
 */
const renderArchiveHubs = (base: { scripts: string; preloads: string }): RouteOutput[] => {
  const snapshot = loadSnapshot();
  if (!snapshot) return [];
  const paths = Object.fromEntries(
    LOCALES.map((loc) => [loc, eventsArchivePath(loc)]),
  ) as Record<Locale, string>;

  const hreflangTags = [
    ...LOCALES.map(
      (loc) =>
        `<link rel="alternate" hreflang="${escapeHtml(LOCALE_LABELS[loc].htmlLang)}" href="${escapeHtml(absoluteUrl(paths[loc], ORIGIN))}" />`,
    ),
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(absoluteUrl(paths.en, ORIGIN))}" />`,
  ].join('\n    ');

  return LOCALES.map((locale) => {
    const seo = EVENTS_ARCHIVE_SEO[locale];
    const href = absoluteUrl(paths[locale], ORIGIN);
    const hubHref = hrefForTarget('arrangementer', locale);
    const hubLabel = PAGE_LABELS[locale].arrangementer ?? 'Arrangementer';
    const prefix = LOCALE_PREFIX[locale] || '';
    const homeHref = normalizeInternalPath(prefix || '/');
    const navHtml = linksFor(NAV_ROUTES, locale)
      .map((n) => `<a href="${escapeHtml(n.href)}">${escapeHtml(n.label)}</a>`)
      .join(' · ');
    const archived = (snapshot.events[locale] ?? []).filter((e) => e.archived);
    const listHtml = archived.length
      ? `<ul style="margin:0;padding-left:1.25rem;line-height:1.8">
        ${archived
          .map(
            (e) =>
              `<li><a href="${escapeHtml(detailPath('events', locale, e.slug))}">${escapeHtml(e.title)}</a> — ${escapeHtml(ENDED_LABEL[locale])}</li>`,
          )
          .join('\n        ')}
      </ul>`
      : '<p style="color:#567">—</p>';

    const bodyHtml = `<div id="root"><div data-prerender="events-archive" data-canonical="arrangementer/arkiv" data-locale="${escapeHtml(locale)}" style="min-height:100vh;padding:2rem 1.25rem;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0a2540;background:#f7f6f2">
  <header style="max-width:960px;margin:0 auto 2rem">
    <a href="${escapeHtml(homeHref)}" style="font-weight:700;font-size:1.125rem;text-decoration:none;color:inherit">Bjorli</a>
    <nav aria-label="Primary" style="font-size:0.95rem;color:#456;margin-top:0.5rem">${navHtml}</nav>
  </header>
  <main style="max-width:960px;margin:0 auto">
    <nav aria-label="Breadcrumb" style="font-size:0.9rem;color:#567;margin:0 0 1rem"><a href="${escapeHtml(homeHref)}">Bjorli</a> › <a href="${escapeHtml(hubHref)}">${escapeHtml(hubLabel)}</a></nav>
    <h1 style="font-size:clamp(1.6rem,3.5vw,2.4rem);line-height:1.15;margin:0 0 0.75rem">${escapeHtml(seo.title.split(' | ')[0])}</h1>
    <p style="font-size:1.125rem;line-height:1.55;max-width:65ch;margin:0 0 1.25rem;color:#334">${escapeHtml(seo.description)}</p>
    ${listHtml}
    <p style="margin:1.5rem 0 0"><a href="${escapeHtml(hubHref)}">${escapeHtml(hubLabel)}</a></p>
  </main>
</div></div>`;

    const html = buildHtmlDocument({
      htmlLang: LOCALE_LABELS[locale].htmlLang,
      title: seo.title,
      description: seo.description,
      href,
      hreflangTags,
      ogLocale: LOCALE_LABELS[locale].ogLocale,
      ogAlternates: LOCALES.filter((l) => l !== locale)
        .map((l) => `<meta property="og:locale:alternate" content="${escapeHtml(LOCALE_LABELS[l].ogLocale)}" />`)
        .join('\n    '),
      ogImage: ORIGIN + ogImageForCanonicalPath('/arrangementer'),
      jsonLdTags: '',
      robots: 'noindex, follow',
      bodyHtml,
      base,
    });

    return {
      filePath: `${paths[locale].replace(/^\//, '').replace(/\/$/, '')}/index.html`,
      html,
      locale,
      canonical: 'arrangementer/arkiv',
      title: seo.title,
    };
  });
};

/**
 * Build-time assertion: every internal <a>/<link> href in generated HTML
 * must resolve to a generated page, a static file or a registered app
 * route, and must point straight at the canonical target (no redirect
 * sources, trailing-slash form). Query strings and fragments are ignored;
 * URL-encoded paths are decoded. External, mailto: and tel: are skipped.
 */
const assertInternalLinks = (): void => {
  const pages: { page: string; html: string }[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const abs = resolve(dir, name);
      if (statSync(abs).isDirectory()) { if (name !== 'assets') walk(abs); }
      else if (name.endsWith('.html')) pages.push({ page: abs.slice(DIST.length), html: readFileSync(abs, 'utf8') });
    }
  };
  walk(DIST);
  const redirectsPath = resolve(DIST, '_redirects');
  const redirects = parseRedirectSources(existsSync(redirectsPath) ? readFileSync(redirectsPath, 'utf8') : '');
  const shells = new Set(APP_SHELL_ROUTES);
  const exists = (p: string): boolean => {
    if (shells.has(p)) return true;
    const rel = p.replace(/^\//, '');
    if (!rel) return existsSync(resolve(DIST, 'index.html'));
    const abs = resolve(DIST, rel);
    if (p.endsWith('/')) return existsSync(resolve(abs, 'index.html'));
    return existsSync(abs) && statSync(abs).isFile();
  };
  // Source asset paths only exist on the dev server; in production they 404.
  const leaked = pages.filter((p) => p.html.includes('/src/assets/'));
  if (leaked.length) {
    throw new Error(`[prerender] /src/assets/ found in ${leaked.length} HTML file(s), e.g. ${leaked.slice(0, 5).map((p) => p.page).join(', ')}`);
  }
  const problems = findLinkProblems(pages, exists, redirects);
  if (problems.length) {
    const sample = problems.slice(0, 40).map((x) => `  - ${x.page}: ${x.href} (${x.reason})`).join('\n');
    throw new Error(`[prerender] internal link check failed: ${problems.length} problem(s)\n${sample}`);
  }
  // eslint-disable-next-line no-console
  console.log(`[prerender] internal links: ${pages.length} HTML files checked, all internal links resolve to canonical targets.`);
};

const writeOutput = (out: RouteOutput): void => {
  const abs = resolve(DIST, out.filePath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, out.html, 'utf8');
};

/**
 * Build-time assertion: every HTML URL advertised in public/sitemap.xml
 * must have a matching prerendered file in dist. Runs AFTER prerender so
 * the dist output exists.
 *
 *   https://bjorli.no/                    -> dist/index.html
 *   https://bjorli.no/sommer/             -> dist/sommer/index.html
 *   https://bjorli.no/en/ski-holiday-norway/ -> dist/en/ski-holiday-norway/index.html
 *
 * Direction is one-way: a prerendered page that is not in the sitemap is
 * fine; a sitemap URL without a prerendered page is a build failure.
 * Non-HTML resources (sitemaps, feeds, files with an extension) are ignored.
 */
const assertSitemapCoverage = (): void => {
  const sitemapPath = resolve(process.cwd(), 'public/sitemap.xml');
  if (!existsSync(sitemapPath)) {
    throw new Error('[prerender] public/sitemap.xml not found — run build-sitemap first.');
  }
  const xml = readFileSync(sitemapPath, 'utf8');
  const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) =>
    m[1].replace(/&amp;/g, '&').trim(),
  );
  // Every hreflang alternate advertised in the sitemap must ALSO resolve to a
  // prerendered page — an alternate pointing at a missing route or a redirect
  // source is exactly the "hreflang to redirect or broken page" class of
  // defect. Alternates are deduped: the same set repeats per sibling URL.
  const alternateHrefs = Array.from(
    new Set(
      Array.from(xml.matchAll(/<xhtml:link[^>]*href="([^"]+)"/g)).map((m) =>
        m[1].replace(/&amp;/g, '&').trim(),
      ),
    ),
  );
  // Redirect sources declared in public/_redirects must never be advertised
  // as a canonical or hreflang URL.
  const redirectSources = new Set<string>();
  const redirectsPath = resolve(process.cwd(), 'public/_redirects');
  if (existsSync(redirectsPath)) {
    for (const line of readFileSync(redirectsPath, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const source = trimmed.split(/\s+/)[0];
      if (!source.startsWith('/') || source.includes('*') || source.includes(':')) continue;
      redirectSources.add(source.replace(/\/+$/, '') || '/');
    }
  }

  const failures: { url: string; expected: string }[] = [];
  let checked = 0;
  for (const loc of [...locs, ...alternateHrefs]) {
    let pathname: string;
    try {
      pathname = new URL(loc).pathname;
    } catch {
      failures.push({ url: loc, expected: '(unparseable URL in sitemap)' });
      continue;
    }
    // Sitemap <loc> values may be percent-encoded (non-ASCII slugs such as
    // /sv/spårkarta/); dist paths are written with the raw characters.
    let decoded = pathname;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      /* keep the raw pathname if it is not valid percent-encoding */
    }
    const clean = decoded.replace(/\/+$/, '');
    const lastSegment = clean.split('/').pop() ?? '';
    // Skip non-HTML resources: sitemaps, feeds, anything with a file extension.
    if (/\.[a-z0-9]{2,5}$/i.test(lastSegment)) continue;
    checked += 1;
    if (redirectSources.has(clean === '' ? '/' : clean)) {
      failures.push({ url: loc, expected: '(URL is a redirect source in public/_redirects)' });
      continue;
    }
    const rel = clean === '' ? 'index.html' : `${clean.replace(/^\//, '')}/index.html`;
    if (!existsSync(resolve(DIST, rel))) {
      failures.push({ url: loc, expected: `dist/${rel}` });
    }
  }

  if (failures.length) {
    const detail = failures
      .map((f) => `  - ${f.url}\n      expected prerendered file: ${f.expected}`)
      .join('\n');
    throw new Error(
      `[prerender] sitemap coverage FAILED — ${failures.length} of ${checked} sitemap HTML URL(s) have no prerendered page:\n${detail}`,
    );
  }
  // eslint-disable-next-line no-console
  console.log(
    `[prerender] sitemap coverage: all ${checked} sitemap HTML URLs (${locs.length} <loc> + ${alternateHrefs.length} unique hreflang alternates) resolve to a prerendered file and none is a redirect source.`,
  );
};

const run = () => {
  // (see assertSitemapCoverage below — it runs last, once dist is written)
  const base = readBaseTemplate();
  const results: RouteOutput[] = [];
  const skipped: string[] = [];

  for (const canonical of ROUTES) {
    for (const locale of LOCALES) {
      const out = renderRoute(canonical, locale, base);
      if (!out) {
        skipped.push(`${canonical}@${locale}`);
        continue;
      }
      writeOutput(out);
      results.push(out);
    }
  }

  // ── Standalone pages outside the (route x locale) matrix ─────────────
  const standalones: StandaloneSpec[] = [];

  // /handel — Norwegian-only page in the router; hreflang self only.
  const handelSeo = seoForCanonicalPath('/handel', 'no');
  if (handelSeo) {
    const handelHref = absoluteUrl('/handel', ORIGIN);
    standalones.push({
      path: '/handel',
      locale: 'no',
      seo: handelSeo,
      seoLookupPath: '/handel',
      hreflangs: [
        { hreflang: 'no', href: handelHref },
        { hreflang: 'x-default', href: handelHref },
      ],
      skeletonKey: 'handel',
      groupKey: 'handel',
    });
  }

  // /sommer/tafjordfjella + localized siblings — real routes in App.tsx
  // with their own ROUTE_SEO entries, listed in sitemap.xml.
  const tafjordHreflangs: HreflangAlt[] = LOCALES.map((l) => ({
    hreflang: LOCALE_LABELS[l].htmlLang,
    href: absoluteUrl(tafjordfjellaPath(l), ORIGIN),
  }));
  tafjordHreflangs.push({
    hreflang: 'x-default',
    href: absoluteUrl(tafjordfjellaPath('en'), ORIGIN),
  });
  for (const locale of LOCALES) {
    const seo = seoForCanonicalPath('/sommer/tafjordfjella', locale);
    if (!seo) {
      skipped.push(`sommer/tafjordfjella@${locale}`);
      continue;
    }
    standalones.push({
      path: tafjordfjellaPath(locale),
      locale,
      seo,
      seoLookupPath: '/sommer/tafjordfjella',
      hreflangs: tafjordHreflangs,
      skeletonKey: 'sommer',
      groupKey: 'sommer/tafjordfjella',
    });
  }

  // Ski-holiday landing — EN/DE/SV/DA/NL, own slug per language, no NO
  // version (see src/lib/seo/skiHolidayNorwaySeo.ts). Every version links
  // all five + x-default (EN). The old un-prefixed /ski-holiday-norway
  // 301s to the EN page via public/_redirects.
  const skiHolidayHreflangs = [
    ...SKI_HOLIDAY_LOCALES.map((l) => ({
      hreflang: l,
      href: absoluteUrl(SKI_HOLIDAY_PAGES[l].path, ORIGIN),
    })),
    { hreflang: 'x-default', href: absoluteUrl(SKI_HOLIDAY_PAGES.en.path, ORIGIN) },
  ];
  for (const l of SKI_HOLIDAY_LOCALES) {
    const page = SKI_HOLIDAY_PAGES[l];
    standalones.push({
      path: page.path,
      locale: l,
      seo: { title: page.title, description: page.description },
      seoLookupPath: '/vinter',
      leadKey: '/ski-holiday-norway',
      hreflangs: skiHolidayHreflangs,
      // Generic skeleton with the page's own H1/lead; the ski-centre
      // skeleton showed the ski resort's H1 instead of this page's.
      skeletonKey: 'vinter',
      groupKey: 'ski-holiday-norway',
    });
  }

  for (const spec of standalones) {
    const out = renderStandalone(spec, base);
    writeOutput(out);
    results.push(out);
  }

  // ── Event archive hubs (noindex, follow; not in the sitemap) ─────────
  for (const out of renderArchiveHubs(base)) {
    writeOutput(out);
    results.push(out);
  }

  // ── Detail pages from the build-time CMS snapshot ────────────────────
  for (const out of renderDetailPages(base)) {
    writeOutput(out);
    results.push(out);
  }

  // ── App-only routes (noindex shells) + 404 page ─────────────────────
  // Cloudflare Pages returns HTTP 404 with dist/404.html for any path that
  // has no file. Every public page is prerendered above; app-only routes
  // (editor login, reset password, MFA, admin, submit forms) get a noindex
  // shell so they keep working on direct load.
  for (const route of APP_SHELL_ROUTES) {
    writeOutput({ filePath: route.slice(1) + 'index.html', html: appShellHtml(base), locale: 'no', canonical: 'app-shell', title: 'Bjorli' });
  }
  const notFoundLinks = [
    { label: 'Bjorli (norsk)', href: '/' },
    ...(['vinter', 'sommer', 'vaer-og-webkamera', 'heiskort', 'overnatting', 'arrangementer'] as CanonicalRoute[]).map((r) => ({
      label: PAGE_LABELS.no[r] ?? r,
      href: normalizeInternalPath('/' + slugForCanonical(r, 'no')),
    })),
    ...(['en', 'de', 'nl', 'da', 'sv'] as Locale[]).map((l) => ({ label: `Bjorli (${LOCALE_LABELS[l].htmlLang})`, href: `/${l}/` })),
  ];
  writeFileSync(resolve(DIST, '404.html'), notFoundHtml({ ...base, links: notFoundLinks }), 'utf8');

  assertInternalLinks();

  const grouped: Record<string, number> = {};
  for (const r of results) grouped[r.canonical] = (grouped[r.canonical] ?? 0) + 1;

  // eslint-disable-next-line no-console
  console.log(
    `[prerender] wrote ${results.length} HTML files across ${Object.keys(grouped).length} canonical routes:`,
  );
  for (const [k, v] of Object.entries(grouped)) {
    // eslint-disable-next-line no-console
    console.log(`  - ${k}: ${v} locales`);
  }
  if (skipped.length) {
    // eslint-disable-next-line no-console
    console.warn(`[prerender] skipped (no SEO entry): ${skipped.join(', ')}`);
  }

  // ── Coverage check ────────────────────────────────────────────────
  // Warn (do not fail the build) when a canonical route exists in the
  // route registry but is not covered by prerender. This flags any new
  // public page added after Wave 2 so it can be scheduled for a future
  // wave. We deliberately skip routes we know are excluded on purpose.
  const EXCLUDED_FROM_COVERAGE: ReadonlySet<CanonicalRoute> = new Set<CanonicalRoute>([
    'livecams', // legacy alias; Cloudflare 301 → vaer-og-webkamera
    'praktisk-info', // unpublished (see App.tsx)
  ]);
  const covered = new Set<string>(ROUTES);
  const missing: CanonicalRoute[] = (Object.keys(ROUTE_SLUGS) as CanonicalRoute[]).filter(
    (k) => !covered.has(k) && !EXCLUDED_FROM_COVERAGE.has(k),
  );
  if (missing.length) {
    // eslint-disable-next-line no-console
    console.warn(
      `[prerender] coverage: ${missing.length} canonical route(s) in registry but NOT prerendered — consider adding to ROUTES:\n  - ${missing.join('\n  - ')}`,
    );
  } else {
    // eslint-disable-next-line no-console
    console.log('[prerender] coverage: all indexable canonical routes are prerendered.');
  }

  assertSitemapCoverage();
};

run();
