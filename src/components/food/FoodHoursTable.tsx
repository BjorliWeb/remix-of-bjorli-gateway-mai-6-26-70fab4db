import type { Locale } from '@/i18n/locales/types';
import type { HoursTable } from '@/lib/food/hoursTable';

const LABELS: Record<Locale, { date: string; today: string }> = {
  no: { date: 'Dato', today: 'I dag' },
  en: { date: 'Date', today: 'Today' },
  de: { date: 'Datum', today: 'Heute' },
  nl: { date: 'Datum', today: 'Vandaag' },
  da: { date: 'Dato', today: 'I dag' },
  sv: { date: 'Datum', today: 'I dag' },
};

/**
 * Opening hours for the Fjellkafe venues and warming room side by side, in the panel grammar
 * used on the homepage (rounded card, hairline rows, small uppercase labels).
 * Today's row is tinted and marked; confirmed closed and missing hours are
 * muted so open times carry the eye.
 */
export function FoodHoursTable({ table, locale, labelledBy }: { table: HoursTable; locale: Locale; labelledBy: string }) {
  const l = LABELS[locale] ?? LABELS.no;
  if (!table.rows.length) return null;
  return (
    <div className="mt-3 max-w-full overflow-x-auto rounded-2xl bg-card ring-1 ring-border/70 shadow-[0_18px_44px_-28px_hsl(var(--season-deep)/0.45)]" data-food-hours-table tabIndex={0} role="region" aria-labelledby={labelledBy}>
      <table className="w-full min-w-[32rem] border-collapse text-left" aria-labelledby={labelledBy}>
        <thead>
          <tr className="bg-secondary/[0.07]">
            <th scope="col" className="px-4 py-3 text-[10px] md:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground md:px-5">{l.date}</th>
            {table.columns.map((column) => (
              <th key={column.slug} scope="col" className="px-3 py-3 font-display text-sm md:text-base font-semibold leading-tight text-foreground last:pr-4 md:last:pr-5">{column.name}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {table.rows.map((row) => (
            <tr key={row.start} className={row.today ? 'bg-secondary/[0.05]' : undefined} aria-current={row.today ? 'date' : undefined}>
              <th scope="row" className="px-4 py-3 align-top text-sm md:text-base font-medium text-foreground md:px-5">
                <span className="whitespace-nowrap">{row.label}</span>
                {row.today && (
                  <span className="mt-1.5 block w-fit rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-secondary-foreground">{l.today}</span>
                )}
              </th>
              {row.cells.map((cell, index) => (
                <td
                  key={table.columns[index].slug}
                  className={`px-3 py-3 align-top whitespace-nowrap tabular-nums last:pr-4 md:last:pr-5 ${cell.state === 'open' ? 'text-sm md:text-base font-semibold text-foreground' : cell.state === 'closed' ? 'text-sm md:text-base text-muted-foreground' : 'text-xs md:text-sm text-muted-foreground/80'}`}
                >
                  {cell.text}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
