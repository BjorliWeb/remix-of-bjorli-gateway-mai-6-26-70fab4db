import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Utensils } from 'lucide-react';
import type { Locale } from '@/i18n/locales/types';
import { useLocalizedPath } from '@/i18n/useLocalizedPath';
import { FOOD_TODAY_LABEL, type FoodNowEntry } from '@/lib/food/todayStatus';

/**
 * «Mat og drikke i dag» under the live status on the homepage: a small sibling
 * of the Fnugg instrument panel, in the same grammar (display-weight reading,
 * small uppercase label, hairline dividers), so today's food hours read as
 * part of the resort's live state rather than a footnote.
 *
 * Computed in the browser for the current Oslo moment, never in prerendered
 * HTML, so a page built yesterday cannot show yesterday's hours. The published
 * food content is loaded after first paint and does not enlarge the homepage
 * bundle.
 */
const FoodTodayStatus = ({ locale }: { locale: Locale }) => {
  const lp = useLocalizedPath();
  const [entries, setEntries] = useState<FoodNowEntry[]>([]);

  useEffect(() => {
    let active = true;
    const update = async () => {
      const [{ getPublishedFoodSnapshot }, { foodNow }, { osloLocalDateTime }] = await Promise.all([
        import('@/lib/food/published'),
        import('@/lib/food/todayStatus'),
        import('@/lib/food/openingHours'),
      ]);
      if (active) setEntries(foodNow(getPublishedFoodSnapshot(), locale, osloLocalDateTime()));
    };
    void update().catch(() => { if (active) setEntries([]); });
    // Keep «Åpent nå» honest while the page stays open, also past closing time and midnight.
    const timer = window.setInterval(() => void update().catch(() => undefined), 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [locale]);

  if (entries.length === 0) return null;
  const label = FOOD_TODAY_LABEL[locale];
  // Same width as the Fnugg instrument panel above, so the two read as a pair.
  const columns = entries.length <= 3 ? ['', 'md:grid-cols-[auto_1fr]', 'md:grid-cols-[auto_1fr_1fr]', 'md:grid-cols-[auto_1fr_1fr_1fr]'][entries.length] : 'md:grid-cols-2';

  return (
    <Link
      to={lp('/mat-og-drikke')}
      data-food-today
      aria-label={`${label}: ${entries.map((e) => `${e.name} ${e.hours}, ${e.stateText}${e.nextText ? `, ${e.nextText}` : ''}`).join('; ')}`}
      className={`group mt-5 grid w-full max-w-4xl ${columns} gap-px overflow-hidden rounded-2xl bg-border/70 ring-1 ring-border/70 shadow-[0_18px_44px_-28px_hsl(var(--season-deep)/0.45)] transition-[box-shadow] duration-300 ease-out hover:ring-secondary/50 hover:shadow-[0_22px_48px_-26px_hsl(var(--season-deep)/0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`}
    >
      {/* Lead cell: what this is and where it goes. */}
      <span className="flex items-center justify-between gap-3 bg-secondary/[0.07] px-4 py-3 md:justify-start md:px-5 md:py-5">
        <span className="inline-flex items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-card ring-1 ring-secondary/25">
            <Utensils className="h-4 w-4 text-secondary" aria-hidden />
          </span>
          <span className="font-display text-base font-semibold leading-tight text-foreground md:whitespace-nowrap">{label}</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-secondary transition-transform duration-300 ease-out group-hover:translate-x-1" aria-hidden />
      </span>

      {entries.map((entry) => (
        <span key={entry.slug} className="flex flex-col justify-center bg-card px-4 py-4 md:px-5 md:py-5">
          <span className="whitespace-nowrap font-display text-2xl md:text-[1.75rem] font-bold leading-none tracking-tight tabular-nums text-foreground">{entry.hours}</span>
          <span className="mt-2 truncate text-[10px] md:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{entry.name}</span>
          <span className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-medium">
            <span className={`inline-flex items-center gap-2 ${entry.state === 'open' ? 'text-secondary' : 'text-muted-foreground'}`}>
              {entry.state === 'open' && (
                <span className="relative flex h-2 w-2" aria-hidden>
                  <span className="absolute inline-flex h-full w-full rounded-full bg-secondary opacity-60 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-secondary" />
                </span>
              )}
              {entry.stateText}
            </span>
            {/* When it opens again, only when every day in between is confirmed. */}
            {entry.nextText && (
              <>
                <span className="text-muted-foreground/60" aria-hidden>·</span>
                <span className="text-secondary">{entry.nextText}</span>
              </>
            )}
          </span>
        </span>
      ))}
    </Link>
  );
};

export default FoodTodayStatus;
