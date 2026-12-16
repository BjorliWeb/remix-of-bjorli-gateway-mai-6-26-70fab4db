import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Utensils } from 'lucide-react';
import type { Locale } from '@/i18n/locales/types';
import { useLocalizedPath } from '@/i18n/useLocalizedPath';
import { FOOD_TODAY_LABEL, type FoodTodayEntry } from '@/lib/food/todayStatus';

/**
 * «Mat og drikke i dag» under the live status on the homepage.
 *
 * Computed in the browser for today's Oslo date, never in prerendered HTML,
 * so a page built yesterday cannot show yesterday's hours. The published food
 * content is loaded after first paint and does not enlarge the homepage bundle.
 */
const FoodTodayStatus = ({ locale }: { locale: Locale }) => {
  const lp = useLocalizedPath();
  const [entries, setEntries] = useState<FoodTodayEntry[]>([]);

  useEffect(() => {
    let active = true;
    const update = async () => {
      const [{ getPublishedFoodSnapshot }, { foodToday }, { osloLocalDateTime }] = await Promise.all([
        import('@/lib/food/published'),
        import('@/lib/food/todayStatus'),
        import('@/lib/food/openingHours'),
      ]);
      if (active) setEntries(foodToday(getPublishedFoodSnapshot(), locale, osloLocalDateTime().date));
    };
    void update().catch(() => { if (active) setEntries([]); });
    // Pick up a new day if the page stays open past midnight.
    const timer = window.setInterval(() => void update().catch(() => undefined), 5 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [locale]);

  if (entries.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground" data-food-today>
      <Link to={lp('/mat-og-drikke')} className="inline-flex items-center gap-1 font-medium text-secondary hover:underline">
        <Utensils className="h-3.5 w-3.5" aria-hidden /> {FOOD_TODAY_LABEL[locale]}:
      </Link>
      {entries.map((entry, i) => (
        <span key={entry.slug} className="inline-flex items-center gap-2">
          {i > 0 && <span className="text-muted-foreground/60" aria-hidden>·</span>}
          <span><span className="text-foreground">{entry.name}</span> <span className="tabular-nums">{entry.hours}</span></span>
        </span>
      ))}
    </p>
  );
};

export default FoodTodayStatus;
