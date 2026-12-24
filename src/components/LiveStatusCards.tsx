import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Mountain,
  Activity,
  CloudSnow,
  Thermometer,
  Clock,
  Camera,
} from 'lucide-react';
import { loadSupabase } from '@/integrations/supabase/lazy';
import { useLanguage } from '@/i18n/LanguageContext';
import { useLocalizedPath, stripLocalePrefix } from '@/i18n/useLocalizedPath';
import { publicOpeningSections } from '@/lib/openingHours/seasonView';
import { osloToday } from '@/lib/openingHours/season';
import { useChristmasCardExpiry } from '@/hooks/useChristmasCardExpiry';
import type { Dictionary } from '@/i18n/locales/types';
import { fill } from '@/i18n/fill';
import type { CmsStatusSection } from '@/lib/cms';
import { useBjorliStatus } from '@/hooks/useBjorliStatus';
import type { BjorliFnuggStatus } from '@/lib/integrations/fnugg';
import LiveFnuggStatus from '@/components/LiveFnuggStatus';
import FoodTodayStatus from '@/components/FoodTodayStatus';
import { track, type AnalyticsEventName } from '@/lib/analytics';
import { revealUp, REVEAL_VIEWPORT } from '@/lib/motion';

/**
 * Live operational status cards. Pulls from `operational_status` table
 * (admin-managed) with realtime subscription. Falls back to the CMS-supplied
 * static values if the database has no rows for the active language.
 *
 * Stays in the components layer; database access is encapsulated here so the
 * rest of the homepage remains CMS-agnostic.
 */

interface StatusRow {
  metric_key: string;
  value: string;
  label: string;
  icon: string;
  sort_order: number;
}

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  lifts: Mountain,
  slopes: Activity,
  snow: CloudSnow,
  temperature: Thermometer,
  mountain: Mountain,
  clock: Clock,
  camera: Camera,
};

const EM_DASH = '—';

/** Map a card icon key to the Fnugg-derived live value + a screen-reader label. */
function liveValueFor(
  icon: string,
  s: BjorliFnuggStatus,
  live: Dictionary['live'],
): { value: string | null; ariaLabel: string | null } {
  const fmtRatio = (open: number | null, total: number | null) =>
    open === null && total === null ? null : `${open ?? EM_DASH}/${total ?? EM_DASH}`;

  switch (icon) {
    case 'lifts': {
      return {
        value: fmtRatio(s.liftsOpen, s.liftsTotal) ?? `${EM_DASH}/${EM_DASH}`,
        ariaLabel:
          s.liftsOpen !== null && s.liftsTotal !== null
            ? fill(live.ariaLifts, { open: s.liftsOpen, total: s.liftsTotal })
            : live.ariaLiftsNA,
      };
    }
    case 'slopes': {
      return {
        value: fmtRatio(s.slopesOpen, s.slopesTotal) ?? `${EM_DASH}/${EM_DASH}`,
        ariaLabel:
          s.slopesOpen !== null && s.slopesTotal !== null
            ? fill(live.ariaSlopes, { open: s.slopesOpen, total: s.slopesTotal })
            : live.ariaSlopesNA,
      };
    }
    case 'snow': {
      const v = s.snowDepthCm;
      return {
        value: v === null ? `${EM_DASH} cm` : `${Math.round(v)} cm`,
        ariaLabel: v === null ? live.ariaSnowNA : fill(live.ariaSnow, { cm: Math.round(v) }),
      };
    }
    case 'temperature': {
      const v = s.temperatureC;
      if (v === null) return { value: `${EM_DASH}°C`, ariaLabel: live.ariaTempNA };
      const rounded = Math.round(v);
      const spoken = rounded < 0 ? `${live.minus} ${Math.abs(rounded)}` : `${rounded}`;
      return { value: `${rounded}°C`, ariaLabel: fill(live.ariaTemp, { deg: spoken }) };
    }
    default:
      return { value: null, ariaLabel: null };
  }
}

const fadeUp = revealUp;

const LiveStatusCards = ({
  section,
  overlapPrevious = false,
}: {
  section: CmsStatusSection;
  overlapPrevious?: boolean;
}) => {
  const { locale, d } = useLanguage();
  const language = locale;
  const lp = useLocalizedPath();
  const { pathname } = useLocation();
  useChristmasCardExpiry();
  const christmas = stripLocalePrefix(pathname).path === '/'
    ? publicOpeningSections(locale, osloToday()).find((s) => s.id === 'christmas')
    : undefined;
  const [rows, setRows] = useState<StatusRow[] | null>(null);
  const { status: fnugg, state: fnuggState, hasLiveData } = useBjorliStatus();

  useEffect(() => {
    let active = true;

    let removeChannel: (() => void) | null = null;

    const load = async () => {
      const supabase = await loadSupabase();
      // Try the active language first, fall back to Norwegian.
      let { data } = await supabase
        .from('operational_status')
        .select('metric_key,value,label,icon,sort_order')
        .eq('is_active', true)
        .eq('language', language)
        .order('sort_order', { ascending: true });

      if ((!data || data.length === 0) && language !== 'no') {
        const fallback = await supabase
          .from('operational_status')
          .select('metric_key,value,label,icon,sort_order')
          .eq('is_active', true)
          .eq('language', 'no')
          .order('sort_order', { ascending: true });
        data = fallback.data;
      }
      if (active) setRows(data ?? []);
    };

    load();

    loadSupabase().then((supabase) => {
      if (!active) return;
      const ch = supabase
        .channel('operational_status_changes')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'operational_status' },
          () => load(),
        )
        .subscribe();
      removeChannel = () => supabase.removeChannel(ch);
    });

    return () => {
      active = false;
      removeChannel?.();
    };
  }, [language]);

  // Use live rows when available, otherwise CMS fallback.
  const cards =
    rows && rows.length > 0
      ? rows.map((r) => ({ icon: r.icon, value: r.value, label: r.label }))
      : section.cards;

  // Overlay live Fnugg values on top of CMS/admin cards. Fnugg is the source
  // of truth for the four operational metrics; the CMS only supplies labels
  // and ordering when Fnugg has no value for that icon.

  return (
    <section
      className={`relative z-20 px-4 ${
        overlapPrevious ? '-mt-10 md:-mt-16' : 'pt-10 md:pt-14'
      }`}
    >
      <div className="container mx-auto">
        {/* One instrument panel instead of four floating tiles: hairline
            dividers (gap-px over a border-coloured backing) keep the four
            readings visually related. */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px max-w-4xl mx-auto rounded-2xl overflow-hidden bg-border/70 ring-1 ring-border/70 shadow-[0_18px_44px_-28px_hsl(var(--season-deep)/0.45)]">
          {cards.map((card, i) => {
            const Icon = ICONS[card.icon] || Mountain;
            const live = liveValueFor(card.icon, fnugg, d.live);
            const displayValue = live.value ?? card.value;
            const isLoadingFirst = fnuggState === 'loading' && !hasLiveData && live.value !== null;
            return (
              <motion.div
                key={card.label}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={REVEAL_VIEWPORT}
                variants={fadeUp}
                className="bg-card px-3 py-5 md:px-4 md:py-6 text-center"
                role="group"
                aria-label={live.ariaLabel ?? card.label}
              >
                <Icon className="h-4 w-4 md:h-5 md:w-5 mx-auto mb-2 text-secondary" />
                <div
                  className="font-display text-2xl md:text-[1.75rem] font-bold text-foreground tracking-tight leading-none tabular-nums"
                  aria-live="polite"
                >
                  {isLoadingFirst ? (
                    <span className="inline-block h-5 w-12 rounded bg-muted/60 animate-pulse align-middle" />
                  ) : (
                    displayValue
                  )}
                </div>
                <div className="text-[10px] md:text-[11px] font-semibold text-muted-foreground mt-2 tracking-[0.14em] uppercase">{card.label}</div>
              </motion.div>
            );
          })}
        </div>
        {/* Compact "today / last updated" line — sourced from Fnugg, NOT
            from the Opening Hours page. The Opening Hours page is the
            source of truth for general seasonal hours. */}
        <div className="mt-4 flex flex-col items-center gap-2">
          <LiveFnuggStatus variant="compact" locale={locale} />
          <div className="flex flex-wrap justify-center gap-2 text-sm">
          {section.links.map((link, i) => {
            const Icon = ICONS[link.icon] || Clock;
            // Rename the "Åpningstider i dag" link — homepage live status now
            // answers "is the resort open today" via Fnugg, so the link should
            // simply lead to the page with general / seasonal hours.
            const label =
              link.icon === 'clock' && /i dag/i.test(link.label)
                ? locale === 'no'
                  ? 'Se åpningstider'
                  : link.label.replace(/\s*i dag\s*/i, ' ').trim()
                : link.label;
            // Map status link icons to a tracking event. Falls back to a
            // generic external/internal click event when no mapping exists.
            const eventByIcon: Record<string, AnalyticsEventName> = {
              clock: 'click_opening_hours',
              camera: 'click_weather_webcams',
            };
            const evt = eventByIcon[link.icon] ?? 'click_external_link';
            const onClick = () =>
              track(evt, {
                page_path: typeof window !== 'undefined' ? window.location.pathname : '',
                language: locale,
                link_url: link.href,
                link_text: label,
                outbound: false,
              });
            return (
              <span key={link.href} className="inline-flex items-center gap-2">
                {i > 0 && <span className="text-muted-foreground/60">·</span>}
                <Link
                  to={lp(link.href)}
                  className="text-secondary hover:underline inline-flex items-center gap-1 text-[13px] font-medium"
                  onClick={onClick}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </Link>
              </span>
            );
          })}
          </div>
          {christmas && (
            <section data-opening-section="christmas" aria-labelledby="home-christmas-hours"
              className="mt-5 w-full max-w-4xl bg-card rounded-xl p-6 shadow-md border border-border">
              <div className="flex items-start gap-3 mb-3">
                <Clock className="h-6 w-6 text-secondary shrink-0 mt-0.5" aria-hidden />
                <h2 id="home-christmas-hours" className="font-display text-xl font-bold text-foreground leading-tight">{christmas.title}</h2>
              </div>
              <ul className="space-y-2">
                {christmas.rows.map((r, i) => (
                  <li key={i} className={`text-foreground leading-relaxed ${r.highlight ? 'rounded-lg bg-secondary/10 px-3 py-2' : ''}`}>
                    {r.label && <span className="font-semibold">{r.label}: </span>}{r.text}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {/* Today's food & drink hours from the published food editor content. */}
          <FoodTodayStatus locale={locale} />
        </div>
      </div>
    </section>
  );
};

export default LiveStatusCards;