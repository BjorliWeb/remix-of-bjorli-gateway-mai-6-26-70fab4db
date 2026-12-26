import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, AlertTriangle, ChevronRight, Info } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { useLocalizedPath } from '@/i18n/useLocalizedPath';
import { LOCALE_LABELS, type Locale } from '@/i18n/translations';
import { getAlerts, type CmsAlert, type Language } from '@/lib/cms';
import { loadSupabase } from '@/integrations/supabase/lazy';
import { useBjorliFnuggPosts } from '@/hooks/useBjorliFnuggPosts';
import { type BjorliFnuggPost } from '@/lib/integrations/fnugg';
import FnuggPostVideoPlayer from '@/components/FnuggPostVideoPlayer';

/**
 * Live operational alert banner (Driftsmelding).
 *
 * Source priority (highest first):
 *   1. Critical CMS alert (`level === 'critical'`) — never overridden.
 *   2. Latest Fnugg blog post for Bjorli (resort 177) — daily operational
 *      update during winter season.
 *   3. Any non-critical CMS alert (info / warning).
 *   4. Safe Norwegian fallback ("Ingen ny driftsmelding tilgjengelig akkurat nå.").
 *
 * The CMS path stays plugged into the existing `getAlerts` abstraction, so a
 * future WordPress alert post type just needs to be wired into the adapter.
 * Fnugg posts are NEVER mixed with general opening hours — those live on the
 * Opening Hours page and come from a different content source entirely.
 */

interface FallbackProps {
  label?: string;
  message: string;
  ctaLabel?: string;
  ctaHref?: string;
}

const LEVEL_STYLES: Record<CmsAlert['level'], { wrap: string; icon: string; Icon: React.ComponentType<{ className?: string }> }> = {
  info: {
    wrap: 'border-secondary/30 bg-secondary/10',
    icon: 'text-secondary',
    Icon: Info,
  },
  warning: {
    wrap: 'border-amber-400/40 bg-amber-50 dark:bg-amber-950/30',
    icon: 'text-amber-600 dark:text-amber-400',
    Icon: AlertCircle,
  },
  critical: {
    wrap: 'border-destructive/40 bg-destructive/10',
    icon: 'text-destructive',
    Icon: AlertTriangle,
  },
};

/** External "see all driftsmeldinger" target until we have an internal page. */
const ALL_ALERTS_URL = 'https://fnugg.no/bjorli/';

/** Long weekday + date in the given BCP-47 language (e.g. 'nb-NO', 'de-DE'). */
function formatPostDate(iso: string | null, bcp47 = 'nb-NO'): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(bcp47, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(d);
  } catch {
    return null;
  }
}

/**
 * Avoid awkward duplication when the Fnugg post title is essentially
 * the date itself (a common pattern for daily ops updates).
 */
function isTitleEffectivelyDate(title: string | null, dateLabel: string | null): boolean {
  if (!title || !dateLabel) return false;
  const t = title.toLowerCase().replace(/[.,]/g, '').trim();
  const d = dateLabel.toLowerCase().replace(/[.,]/g, '').trim();
  if (t === d) return true;
  // Loose match: title contains both the day-of-month and the month name.
  const monthMatch = d.match(/[a-zæøå]+$/);
  const dayMatch = d.match(/\d{1,2}/);
  return Boolean(monthMatch && dayMatch && t.includes(dayMatch[0]) && t.includes(monthMatch[0]));
}

function PostImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img src={src} alt={alt} loading="lazy" decoding="async" className="w-full h-auto rounded-xl" onError={() => setFailed(true)} />;
}

const LiveAlertBanner = ({ fallback }: { fallback: FallbackProps }) => {
  const { locale, d } = useLanguage();
  const live = d.live;
  const language = locale as Language;
  const lp = useLocalizedPath();
  const [alert, setAlert] = useState<CmsAlert | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { latest: latestPost, hasLoaded: postsLoaded, state: postsState } = useBjorliFnuggPosts(3);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const items = await getAlerts({ language, limit: 1 });
      if (cancelled) return;
      setAlert(items[0] ?? null);
      setLoaded(true);
    };
    load();

    // Realtime: refresh when admins change alerts.
    let removeChannel: (() => void) | null = null;
    loadSupabase().then((supabase) => {
      if (cancelled) return;
      const channel = supabase
        .channel('alerts-public')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, () => load())
        .subscribe();
      removeChannel = () => supabase.removeChannel(channel);
    });

    return () => {
      cancelled = true;
      removeChannel?.();
    };
  }, [language]);

  // ----- Priority chain -----
  //   1. Critical CMS alert
  //   2. Latest Fnugg post
  //   3. Non-critical CMS alert
  //   4. Safe fallback
  //
  // NOTE: Seasonal handling — daily Fnugg posts are mainly relevant in winter.
  // The frontend currently surfaces them year-round; a future enhancement is
  // to gate this on `useSeason()` so the homepage prioritises the CMS alert
  // path during summer.
  const criticalAlert = alert?.level === 'critical' ? alert : null;
  const nonCriticalAlert = alert && alert.level !== 'critical' ? alert : null;
  const fnuggPost: BjorliFnuggPost | null = !criticalAlert && latestPost ? latestPost : null;

  // Resolve display content based on priority.
  let level: CmsAlert['level'] = 'info';
  let label: string | undefined = fallback.label ?? d.alert.label;
  let dateLine: string | null = null;
  let title: string | null = null;
  let message: string = '';
  let ctaLabel: string | undefined;
  let ctaHref: string | undefined;
  let ctaExternal = false;

  if (criticalAlert) {
    level = 'critical';
    label = criticalAlert.label ?? label;
    message = criticalAlert.message;
    ctaLabel = criticalAlert.ctaLabel;
    ctaHref = criticalAlert.ctaHref;
  } else if (fnuggPost) {
    level = 'info';
    dateLine = formatPostDate(fnuggPost.date, LOCALE_LABELS[locale as Locale]?.bcp47);
    // Fnugg titles are Norwegian, so compare against the Norwegian date.
    title = isTitleEffectivelyDate(fnuggPost.title, formatPostDate(fnuggPost.date)) ? null : fnuggPost.title;
    message = fnuggPost.descriptionText ?? '';
    ctaLabel = live.seeAllUpdates;
    ctaHref = ALL_ALERTS_URL;
    ctaExternal = true;
  } else if (!postsLoaded && postsState !== 'error') {
    // Fnugg posts still loading: hold the space of the usual "latest news"
    // article (measured Oct 2026: ~649px mobile, ~742px at 640, ~400px from
    // 768) instead of rendering nothing, so content below doesn't jump down
    // when it arrives. Also avoids briefly showing a CMS line that the Fnugg
    // post then replaces. Critical alerts still render immediately (above);
    // on a fetch error this falls through to the existing behaviour.
    return (
      <section aria-hidden className="px-4 mt-8 mb-4">
        <div className="container mx-auto max-w-5xl border-y border-border/70 min-h-[620px] sm:min-h-[720px] md:min-h-[390px]" />
      </section>
    );
  } else if (nonCriticalAlert) {
    level = nonCriticalAlert.level;
    label = nonCriticalAlert.label ?? label;
    message = nonCriticalAlert.message;
    ctaLabel = nonCriticalAlert.ctaLabel;
    ctaHref = nonCriticalAlert.ctaHref;
  } else if (loaded && postsLoaded) {
    // Safe fallback — do NOT echo old hardcoded seasonal text.
    message = live.noUpdate;
    ctaLabel = live.seeOpeningHours;
    ctaHref = '/apningstider';
  } else {
    // Still loading — render nothing to avoid a flash of fallback text.
    return null;
  }

  if (!message && !fnuggPost?.title && !fnuggPost?.imageUrl && !fnuggPost?.video) return null;

  const styles = LEVEL_STYLES[level];
  const Icon = styles.Icon;

  // Compact mode: collapse normal info-level updates (Fnugg daily posts,
  // safe fallback, non-critical CMS info) into a single calm line so the
  // hero → status → guest message → intro flow stays continuous. Warnings
  // and critical alerts keep the full expanded card.
  const compact = level === 'info';

  const ctaContent = ctaLabel && ctaHref && (
    ctaExternal ? (
      <a
        href={ctaHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`text-sm font-medium hover:underline shrink-0 inline-flex items-center gap-1 ml-auto sm:ml-0 ${styles.icon}`}
      >
        {ctaLabel} <ChevronRight className="h-4 w-4" />
      </a>
    ) : (
      <Link
        to={lp(ctaHref)}
        className={`text-sm font-medium hover:underline shrink-0 inline-flex items-center gap-1 ml-auto sm:ml-0 ${styles.icon}`}
      >
        {ctaLabel} <ChevronRight className="h-4 w-4" />
      </Link>
    )
  );

  if (fnuggPost) {
    return (
      <section className="px-4 mt-8 mb-4" aria-label={live.latestUpdateAria}>
        <article className="container mx-auto max-w-5xl border-y border-border/70 py-6 md:py-8">
          <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 mb-6">
            <h2 className="font-heading text-xl md:text-2xl font-semibold text-foreground">{live.latestNews}</h2>
            {dateLine && <time dateTime={fnuggPost.date ?? undefined} className="text-sm text-muted-foreground">{dateLine}</time>}
          </header>
          <div className={(fnuggPost.imageUrl || fnuggPost.video?.kind === 'direct') ? 'grid items-start gap-6 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-10' : ''}>
            {(fnuggPost.imageUrl || fnuggPost.video?.kind === 'direct') && (
              <div className="min-w-0 space-y-4">
                {fnuggPost.imageUrl && <PostImage key={fnuggPost.imageUrl} src={fnuggPost.imageUrl} alt={title ?? live.photoAlt} />}
                {fnuggPost.video?.kind === 'direct' && (
                  <FnuggPostVideoPlayer
                    key={fnuggPost.id + ':' + fnuggPost.video.url}
                    src={fnuggPost.video.url}
                    live={live}
                    sourceUrl={ALL_ALERTS_URL}
                  />
                )}
              </div>
            )}
            <div className="min-w-0 md:py-2">
              {/* The update itself is written in Norwegian by the ski centre and
                  shown as the original (marked lang="nb"); other languages get
                  a short note instead of a machine translation. */}
              {live.originalNorwegian && (
                <p className="text-sm text-muted-foreground italic mb-3">{live.originalNorwegian}</p>
              )}
              {title && <h3 lang="nb" className="font-heading text-2xl md:text-3xl font-semibold leading-tight text-foreground mb-4 break-words">{title}</h3>}
              {message && <div lang="nb" className="max-w-prose space-y-4 text-base md:text-lg leading-relaxed text-foreground/90 break-words">
                {message.split(/\r?\n\s*\r?\n/).filter(Boolean).map((paragraph, index) => <p key={index} className="whitespace-pre-line">{paragraph}</p>)}
              </div>}
              {fnuggPost.video?.kind === 'source-link' && (
                <a href={ALL_ALERTS_URL} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4 text-base text-secondary">
                  {live.videoOnFnugg}
                </a>
              )}
              <a href={ALL_ALERTS_URL} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-11 items-center gap-2 text-base md:text-lg font-semibold text-secondary underline underline-offset-4 decoration-secondary/40 hover:decoration-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 rounded-sm">
                {live.fnuggSource} · {ctaLabel}<ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              </a>
            </div>
          </div>
        </article>
      </section>
    );
  }

  if (compact) {
    // Build a tight, single-line guest message. Prefer date as the primary
    // anchor (matches Fnugg ops cadence), then a short snippet of the body.
    const oneLiner = (() => {
      const parts: string[] = [];
      if (dateLine) parts.push(dateLine);
      if (title) parts.push(title);
      const body = message.replace(/\s+/g, ' ').trim();
      if (body) parts.push(body.length > 140 ? `${body.slice(0, 140).trimEnd()}…` : body);
      return parts.join(' · ');
    })();
    return (
      <section className="px-4 mt-5" aria-label={live.latestUpdateAria}>
        <div className="container mx-auto max-w-5xl">
          {/* Mobile: the message drops to its own line (it was truncated to
              a single character between the label and the CTA). */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1.5 text-sm text-foreground/80 border-y border-border/60 py-3">
            <Icon className={`h-4 w-4 shrink-0 ${styles.icon}`} />
            {label && (
              <span className={`text-[11px] font-semibold uppercase tracking-[0.18em] shrink-0 ${styles.icon}`}>
                {label}
              </span>
            )}
            <span className="order-last basis-full line-clamp-2 sm:order-none sm:basis-auto sm:flex-1 sm:truncate">{oneLiner}</span>
            {ctaContent}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 mt-8" aria-label={live.latestUpdateAria}>
      <div className="container mx-auto max-w-5xl">
        <div className={`rounded-xl border p-4 md:p-5 flex items-start gap-3 ${styles.wrap}`}>
          <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${styles.icon}`} />
          <div className="flex-1">
            {label && (
              <div className={`text-xs font-semibold uppercase tracking-wider mb-1 ${styles.icon}`}>{label}</div>
            )}
            {dateLine && (
              // Bold date as text (not just visual) — readable to screen readers.
              <p className="text-sm text-foreground mb-1">
                <strong className="font-semibold">{dateLine}</strong>
              </p>
            )}
            {title && (
              <p className="text-sm font-semibold text-foreground mb-1">{title}</p>
            )}
            <p className="text-sm text-foreground whitespace-pre-line">{message}</p>
          </div>
          {ctaContent}
        </div>
      </div>
    </section>
  );
};

export default LiveAlertBanner;