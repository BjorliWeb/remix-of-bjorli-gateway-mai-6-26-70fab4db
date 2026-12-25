/**
 * Fnugg integration for Bjorli Skisenter (resort id 177).
 *
 * Fnugg is the public Norwegian ski resort data API used by NSF/SkiInfo.
 * Endpoint: https://api.fnugg.no/get/resort/177
 *
 * IMPORTANT — production note:
 * In the future Next.js implementation this MUST be moved behind a server
 * route / Route Handler / Edge Function (e.g. `app/api/status/route.ts`)
 * with `revalidate` set to ~5–15 minutes during winter season. That gives:
 *   - controlled caching (avoids hammering Fnugg)
 *   - resilient error handling on the server
 *   - no CORS surprises in the browser
 *   - a single canonical shape consumed by all clients
 *
 * For the Lovable prototype we fetch directly from the browser. The Fnugg
 * endpoint is public and CORS-enabled, and no secrets are required.
 */

export const FNUGG_RESORT_ID = 177;
export const FNUGG_ENDPOINT = `https://api.fnugg.no/get/resort/${FNUGG_RESORT_ID}`;

/**
 * Fnugg blog/post search endpoint.
 *
 * Fnugg's blog index serves daily operational updates ("driftsmeldinger") that
 * resorts publish during the winter season.
 *
 * VERIFIED 2026-05-02 against the live API (resort 177 = Bjorli Skisenter):
 *   - `include=177`  ❌ returns posts from OTHER resorts (e.g. site_id 78, 162).
 *                       DO NOT USE — it is not a per-site filter.
 *   - `facet=site:177` ✅ returns 129+ Bjorli posts (site_id === 177).
 *                       This is the correct per-resort filter.
 *   - `q=Bjorli`     ⚠️ free-text fallback only — may include posts that merely
 *                       mention "Bjorli". Always re-filter by site_id afterwards.
 *
 * Result envelope: `{ hits: { total, hits: [{ _id, _source }] } }`.
 * Each `_source` has flat fields: title, description, images, date, modified,
 * type, site_id, id, author. `title` is a plain string (NOT `{ rendered }`),
 * `description` is the body HTML, and `images` is a nested object map with original and resized post images.
 *
 * Single article (future use):
 *   /get/blog_post/{site_id}_{wordpress_post_id}     e.g. /get/blog_post/177_2244
 */
export const FNUGG_BLOG_BASE = 'https://api.fnugg.no/search';

function buildBlogUrl(strategy: 'facet' | 'q', size = 3): string {
  const common = `index=blog&type=blog_post&size=${size}&sort=created_at:desc`;
  switch (strategy) {
    case 'facet':
      return `${FNUGG_BLOG_BASE}?${common}&facet=site:${FNUGG_RESORT_ID}`;
    case 'q':
      // Free-text fallback. Always re-filter by site_id === FNUGG_RESORT_ID.
      return `${FNUGG_BLOG_BASE}?${common}&q=Bjorli`;
  }
}

export function fnuggBlogPostUrl(siteId: number | string, postId: number | string): string {
  return `https://api.fnugg.no/get/blog_post/${siteId}_${postId}`;
}

// ---------- Raw response types (partial — only fields we consume) ----------

export interface FnuggLifts {
  open?: number;
  count?: number;
}

export interface FnuggSlopes {
  open?: number;
  count?: number;
}

export interface FnuggConditionsTopSnow {
  depth?: number | string | null;
  /** Newer Fnugg payloads use `depth_slope` for the primary slope snow depth. */
  depth_slope?: number | string | null;
  depth_terrain?: number | string | null;
}

export interface FnuggTemperatureObject {
  value?: number | string | null;
  unit?: string;
}

export interface FnuggConditionsTop {
  snow?: FnuggConditionsTopSnow;
  /** Fnugg returns either a scalar or an object `{ value, unit }`. */
  temperature?: number | string | FnuggTemperatureObject | null;
}

export interface FnuggConditionsCombined {
  top?: FnuggConditionsTop;
}

export interface FnuggConditions {
  combined?: FnuggConditionsCombined;
}

export interface FnuggOpeningHours {
  // Free-form on Fnugg's side — kept loose intentionally.
  [key: string]: unknown;
}

export interface FnuggSource {
  lifts?: FnuggLifts;
  slopes?: FnuggSlopes;
  conditions?: FnuggConditions;
  last_updated?: string;
  resort_open?: boolean | number | string;
  resort_opening_date?: string;
  resort_closing_date?: string;
  opening_hours?: FnuggOpeningHours;
}

export interface FnuggResortResponse {
  _source?: FnuggSource;
}

// ---------- Normalized shape consumed by the UI ----------

export interface BjorliFnuggStatus {
  liftsOpen: number | null;
  liftsTotal: number | null;
  slopesOpen: number | null;
  slopesTotal: number | null;
  snowDepthCm: number | null;
  temperatureC: number | null;
  /** Fnugg `resort_open` — SEASON flag, never proof that lifts run now. */
  resortOpen: boolean | null;
  lastUpdated: string | null;
  /** Inclusive season calendar dates (YYYY-MM-DD) from Fnugg. */
  seasonStart: string | null;
  seasonEnd: string | null;
  /** Ordinary weekly hours keyed by English weekday (monday…sunday). */
  openingHours: Record<string, { from: string; to: string; closed: boolean }> | null;
}

export const EMPTY_FNUGG_STATUS: BjorliFnuggStatus = {
  liftsOpen: null,
  liftsTotal: null,
  slopesOpen: null,
  slopesTotal: null,
  snowDepthCm: null,
  temperatureC: null,
  resortOpen: null,
  lastUpdated: null,
  seasonStart: null,
  seasonEnd: null,
  openingHours: null,
};

const toNumber = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

const toBool = (v: unknown): boolean | null => {
  if (v === true || v === 1 || v === '1' || v === 'true') return true;
  if (v === false || v === 0 || v === '0' || v === 'false') return false;
  return null;
};

/**
 * Pure normalizer — accepts a raw Fnugg payload and returns the safe,
 * UI-friendly shape. All missing values become `null` so the UI can render
 * em-dash placeholders instead of fabricated zeros.
 */
export function normalizeFnuggStatus(raw: FnuggResortResponse | null | undefined): BjorliFnuggStatus {
  const src = raw?._source;
  if (!src) return { ...EMPTY_FNUGG_STATUS };

  const top = src.conditions?.combined?.top;
  // Prefer the explicit `depth`, fall back to `depth_slope` (current Fnugg
  // schema) and finally `depth_terrain` (off-piste / terrain depth).
  const snowDepth = toNumber(top?.snow?.depth) ?? toNumber(top?.snow?.depth_slope);
  const snowDepthTerrain = toNumber(top?.snow?.depth_terrain);

  // Temperature can be a number, a numeric string, or an object `{ value }`.
  const rawTemp = top?.temperature;
  const tempC =
    rawTemp && typeof rawTemp === 'object' && !Array.isArray(rawTemp)
      ? toNumber((rawTemp as FnuggTemperatureObject).value)
      : toNumber(rawTemp as number | string | null | undefined);

  return {
    liftsOpen: toNumber(src.lifts?.open),
    liftsTotal: toNumber(src.lifts?.count),
    slopesOpen: toNumber(src.slopes?.open),
    slopesTotal: toNumber(src.slopes?.count),
    snowDepthCm: snowDepth ?? snowDepthTerrain,
    temperatureC: tempC,
    resortOpen: toBool(src.resort_open),
    lastUpdated: typeof src.last_updated === 'string' ? src.last_updated : null,
    seasonStart: toCalendarDate(src.resort_opening_date),
    seasonEnd: toCalendarDate(src.resort_closing_date),
    openingHours: toOpeningHours(src.opening_hours),
  };
}

const toCalendarDate = (v: unknown): string | null =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const HHMM = /^\d{2}:\d{2}$/;

function toOpeningHours(raw: unknown): BjorliFnuggStatus['openingHours'] {
  if (!raw || typeof raw !== 'object') return null;
  const out: NonNullable<BjorliFnuggStatus['openingHours']> = {};
  for (const day of WEEKDAYS) {
    const d = (raw as Record<string, unknown>)[day] as Record<string, unknown> | undefined;
    if (d && typeof d.from === 'string' && typeof d.to === 'string' && HHMM.test(d.from) && HHMM.test(d.to)) {
      out[day] = { from: d.from, to: d.to, closed: d.closed === true };
    }
  }
  return Object.keys(out).length ? out : null;
}

// ============================================================
// Operational state — single shared rule (React-free, testable)
// ============================================================

export type OperationalState = 'open' | 'closed' | 'seasonClosed' | 'unavailable';
/** fresh ≤30 min · reported 30–120 min (or valid off-hours) · stale = not confirmed */
export type DataFreshness = 'fresh' | 'reported' | 'stale';

const OSLO = 'Europe/Oslo';

/** Calendar parts of `now` in Europe/Oslo. */
export function osloParts(now: Date): { date: string; weekday: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: OSLO, year: 'numeric', month: '2-digit', day: '2-digit',
    weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return {
    date: `${g('year')}-${g('month')}-${g('day')}`,
    weekday: g('weekday').toLowerCase(),
    minutes: Number(g('hour')) * 60 + Number(g('minute')),
  };
}

const isCount = (n: number | null): n is number => n !== null && Number.isInteger(n) && n >= 0;
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * Decide what the site may claim right now. Ordinary opening hours can
 * never make the resort "open" on their own; only valid lift counts can.
 */
export function resolveOperationalState(
  status: BjorliFnuggStatus | null | undefined,
  now: Date,
): OperationalState {
  if (!status || !status.lastUpdated || Number.isNaN(Date.parse(status.lastUpdated))) return 'unavailable';
  const today = osloParts(now);
  if (status.resortOpen === false) return 'seasonClosed';
  if (!status.seasonStart || !status.seasonEnd) return 'unavailable';
  if (today.date < status.seasonStart || today.date > status.seasonEnd) return 'seasonClosed';

  const { liftsOpen, liftsTotal } = status;
  if (!isCount(liftsOpen) || !isCount(liftsTotal) || liftsTotal === 0 || liftsOpen > liftsTotal) {
    return 'unavailable';
  }
  const scheduled = status.openingHours?.[today.weekday];
  if (liftsOpen > 0) {
    if (scheduled?.closed) {
      console.warn('[fnugg] conflict: lifts open on a scheduled closed day; lift counts win', {
        date: today.date, liftsOpen, liftsTotal,
      });
    }
    return 'open';
  }
  return 'closed';
}

/** End (epoch ms) of the most recent scheduled operating period ending ≤ now, looking back 7 days. */
function lastScheduledEnd(status: BjorliFnuggStatus, now: Date): number | null {
  if (!status.openingHours) return null;
  for (let back = 0; back < 8; back++) {
    const probe = new Date(now.getTime() - back * 86_400_000);
    const p = osloParts(probe);
    const day = status.openingHours[p.weekday];
    if (!day || day.closed) continue;
    const endMin = toMin(day.to);
    if (back === 0 && p.minutes < endMin) continue; // today's period not finished
    // Translate Oslo wall-clock end back to an instant: probe minus (probe minutes − end minutes).
    return probe.getTime() - (p.minutes - endMin) * 60_000 - (probe.getTime() % 60_000);
  }
  return null;
}

function inScheduledHours(status: BjorliFnuggStatus, now: Date): boolean {
  const p = osloParts(now);
  const day = status.openingHours?.[p.weekday];
  return !!day && !day.closed && p.minutes >= toMin(day.from) && p.minutes < toMin(day.to);
}

/**
 * How trustworthy Fnugg's `last_updated` is right now. During (or with no
 * known) operating hours: ≤30 min fresh, ≤120 min reported, else stale.
 * Outside scheduled hours, data written after the last scheduled period
 * ended is still valid but shown as "reported", never as live.
 */
export function resolveFreshness(status: BjorliFnuggStatus | null | undefined, now: Date): DataFreshness {
  const t = status?.lastUpdated ? Date.parse(status.lastUpdated) : NaN;
  if (!status || Number.isNaN(t)) return 'stale';
  const ageMin = (now.getTime() - t) / 60_000;
  if (ageMin <= 30) return 'fresh';
  if (ageMin <= 120) return 'reported';
  if (status.openingHours && !inScheduledHours(status, now)) {
    const end = lastScheduledEnd(status, now);
    if (end !== null && t >= end - 60 * 60_000) return 'reported';
  }
  return 'stale';
}

/**
 * Fetch + normalize the live Bjorli status from Fnugg.
 * Throws on network/HTTP errors so the caller can decide on a fallback.
 */
export async function fetchBjorliFnuggStatus(signal?: AbortSignal): Promise<BjorliFnuggStatus> {
  const res = await fetch(FNUGG_ENDPOINT, {
    signal,
    // Browser/CDN cache hint — actual server caching belongs in the future
    // Next.js Route Handler with `revalidate`.
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Fnugg request failed: HTTP ${res.status}`);
  }
  const json = (await res.json()) as FnuggResortResponse;
  return normalizeFnuggStatus(json);
}

// ============================================================
// Blog / "driftsmelding" posts
// ============================================================

/** Raw Fnugg search hit (loose typing — only fields we read). */
export interface FnuggBlogPostSource {
  id?: number | string;
  post_id?: number | string;
  ID?: number | string;
  site_id?: number | string;
  /** Plain string in the live API. Object form kept defensively. */
  title?: string | { rendered?: string };
  /** Post body HTML. */
  description?: string;
  content?: string | { rendered?: string };
  excerpt?: string | { rendered?: string };
  date?: string;
  created_at?: string;
  modified?: string;
  modified_at?: string;
  image?: string;
  featured_image?: string | { url?: string; source_url?: string };
  thumbnail?: string;
  /** Nested map of original and resized post images. */
  images?: Record<string, unknown>;
  /** Live Fnugg posts use a URL string; documented embedded videos can be objects. */
  video?: unknown;
}

export interface FnuggSearchHit {
  _id?: string;
  _source?: FnuggBlogPostSource;
}

export interface FnuggSearchResponse {
  hits?: { hits?: FnuggSearchHit[] } | FnuggSearchHit[];
}

export interface BjorliFnuggPost {
  id: string;
  title: string | null;
  descriptionHtml: string | null;
  descriptionText: string | null;
  date: string | null;
  modified: string | null;
  imageUrl: string | null;
  video: FnuggPostVideo | null;
}

export type FnuggPostVideo = { kind: 'direct'; url: string } | { kind: 'source-link' };

/**
 * Only play HTTPS media hosted by Fnugg in Bjorli's own upload directory.
 * Do not create arbitrary iframes, proxy media or load third-party players.
 * Documented provider objects may be viewed on the original Fnugg page.
 */
export function normalizeFnuggVideo(raw: unknown): FnuggPostVideo | null {
  const value = typeof raw === 'string' ? raw
    : raw && typeof raw === 'object' && 'url' in raw ? raw.url : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    if (url.hostname === 'fnugg.no' &&
        url.pathname.startsWith('/content/uploads/sites/177/') &&
        /\.(mov|mp4|m4v|webm)$/i.test(url.pathname)) {
      return { kind: 'direct', url: url.href };
    }
    // The link destination is always our fixed Fnugg source, never the
    // untrusted URL. Unsupported HTTPS videos remain accessible there.
    return { kind: 'source-link' };
  } catch {
    return null;
  }
}

const pickString = (
  v: string | { rendered?: string; url?: string; source_url?: string } | undefined | null,
): string | null => {
  if (!v) return null;
  if (typeof v === 'string') return v;
  return v.rendered || v.source_url || v.url || null;
};

/**
 * Strip HTML to plain text safely without rendering it.
 * Drops <script>, <style>, images, and converts common block tags to newlines.
 * Pure string operation — no DOM required, so it works in SSR / Node too.
 */
function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<img[^>]*>/gi, '')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>(\s*)/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    // Source posts sometimes carry a stray paragraph break after the first
    // letter of a sentence ("H\n\nøstfargene"). Rejoin a lone capital that
    // is followed by a lowercase continuation; real paragraphs are kept.
    .replace(/(^|[\s.!?])([A-ZÆØÅ])\n\s*([a-zæøå])/g, '$1$2$3')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Truncate at a word/sentence boundary, preserving meaningful line breaks. */
export function truncateExcerpt(text: string, max = 420): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const lastBreak = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('\n'), slice.lastIndexOf(' '));
  return (lastBreak > max * 0.6 ? slice.slice(0, lastBreak) : slice).trimEnd() + '…';
}

export function normalizeFnuggPost(hit: FnuggSearchHit | null | undefined): BjorliFnuggPost | null {
  const src = hit?._source;
  if (!src) return null;
  // Live Fnugg `_id` is `{site_id}_{post_id}` (e.g. "177_2244").
  const composedId =
    src.site_id !== undefined && (src.id ?? src.post_id ?? src.ID) !== undefined
      ? `${src.site_id}_${src.id ?? src.post_id ?? src.ID}`
      : '';
  const id = String(hit?._id ?? composedId ?? '');
  const title = pickString(src.title);
  const html =
    (src.description ? src.description : null) ||
    pickString(src.content) ||
    pickString(src.excerpt);
  const text = html ? htmlToText(html) : null;
  const date = src.date || src.created_at || null;
  const modified = src.modified || src.modified_at || null;
  // Prefer the original image so the full photograph remains visible.
  const imageCandidates = [src.images?.image_full, pickString(src.featured_image), src.image, src.images?.image_1_1_l, src.thumbnail];
  const imageUrl = imageCandidates.find((value): value is string => {
    if (typeof value !== 'string') return false;
    try { return new URL(value).protocol === 'https:'; } catch { return false; }
  }) ?? null;
  const video = normalizeFnuggVideo(src.video);
  if (!id && !title && !text && !video) return null;
  return {
    id: id || `${date ?? 'post'}-${(title ?? '').slice(0, 16)}`,
    title,
    descriptionHtml: html,
    descriptionText: text,
    date,
    modified,
    imageUrl,
    video,
  };
}

export function normalizeFnuggPosts(json: FnuggSearchResponse | null | undefined): BjorliFnuggPost[] {
  if (!json) return [];
  const raw = Array.isArray(json.hits) ? json.hits : json.hits?.hits ?? [];
  return raw.map(normalizeFnuggPost).filter((p): p is BjorliFnuggPost => Boolean(p));
}

/**
 * Fetch the latest Bjorli driftsmeldinger from Fnugg blog index.
 * Tries the documented `include=<resortId>` first; if that returns nothing
 * (Fnugg occasionally requires a different filter), falls back to facet and
 * then a free-text "Bjorli" query so we still surface a reasonable post.
 */
/**
 * Fetch the latest Bjorli driftsmeldinger from Fnugg blog index.
 *
 * Uses `facet=site:177` (verified to scope correctly to Bjorli) and falls
 * back to a free-text `q=Bjorli` query only if the facet endpoint fails.
 * Every returned hit is **defensively re-filtered by `site_id === 177`** so
 * a stray cross-resort hit can never reach the UI.
 */
export async function fetchBjorliFnuggPosts(
  size = 3,
  signal?: AbortSignal,
): Promise<BjorliFnuggPost[]> {
  const strategies: Array<'facet' | 'q'> = ['facet', 'q'];
  for (const strategy of strategies) {
    try {
      const res = await fetch(buildBlogUrl(strategy, size), {
        signal,
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) continue;
      const json = (await res.json()) as FnuggSearchResponse;
      const raw = Array.isArray(json.hits) ? json.hits : json.hits?.hits ?? [];
      // Hard guard: Fnugg's `include=` is misleading and even `q=` may bring
      // in posts from other resorts. Only accept Bjorli (site_id 177).
      const bjorliOnly = raw.filter((h) => Number(h?._source?.site_id) === FNUGG_RESORT_ID);
      const posts = bjorliOnly.map(normalizeFnuggPost).filter((p): p is BjorliFnuggPost => Boolean(p));
      if (posts.length > 0) return posts;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      // try next strategy
    }
  }
  return [];
}