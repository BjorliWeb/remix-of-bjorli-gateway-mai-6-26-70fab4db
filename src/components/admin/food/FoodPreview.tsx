import { lazy, Suspense, useMemo, useState } from 'react';
import { Smartphone, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FoodPreviewProvider } from '@/lib/food/previewContext';
import type { FoodSnapshot, FoodVenueContent } from '@/lib/food/types';
import type { Locale } from '@/i18n/locales/types';
import { FOOD_LOCALES } from '@/lib/food/types';
import { osloToday } from '@/lib/openingHours/season';

const FoodDrink = lazy(() => import('@/pages/FoodDrink'));
const OpeningHours = lazy(() => import('@/pages/OpeningHours'));
const LANGUAGE: Record<Locale, string> = { no: 'Norsk', en: 'English', de: 'Deutsch', nl: 'Nederlands', da: 'Dansk', sv: 'Svenska' };

export type FoodPreviewMode = 'unsaved' | 'draft' | 'published' | 'history';
const MODE: Record<FoodPreviewMode, { text: string; tone: string }> = {
  unsaved: { text: 'KLADD – ulagrede endringer. Dette er ikke publisert og forsvinner hvis du ikke lagrer.', tone: 'border-destructive/50 bg-destructive/10' },
  draft: { text: 'KLADD – lagret, men ikke publisert. Besøkende ser fortsatt den publiserte versjonen.', tone: 'border-secondary/50 bg-secondary/10' },
  published: { text: 'PUBLISERT – dette er innholdet besøkende ser nå.', tone: 'border-emerald-700/50 bg-emerald-700/10' },
  history: { text: 'TIDLIGERE VERSJON – bare til sammenligning. Gjenopprett den fra Versjonshistorikk.', tone: 'border-border bg-muted' },
};

export function FoodPreview({ snapshot, venue, mode = 'draft' }: { snapshot: FoodSnapshot; venue: FoodVenueContent; mode?: FoodPreviewMode }) {
  const [locale, setLocale] = useState<Locale>('no');
  const [date, setDate] = useState(() => osloToday());
  const [device, setDevice] = useState<'mobile' | 'desktop'>('desktop');
  const [page, setPage] = useState<'food' | 'hours'>('food');
  const previewSnapshot = useMemo<FoodSnapshot>(() => ({ ...snapshot, venues: snapshot.venues.map((item) => item.slug === venue.slug ? venue : item) }), [snapshot, venue]);
  return (
    <div className="space-y-4" data-quick-section="preview">
      <div className={`rounded-lg border p-4 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${MODE[mode].tone}`} role="note" tabIndex={-1} data-quick-focus data-preview-mode={mode}>{MODE[mode].text} Bare dette serveringsstedet vises med endringer.</div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Velg språk for forhåndsvisning">{FOOD_LOCALES.map((item) => <Button key={item} type="button" size="sm" variant={locale === item ? 'default' : 'outline'} aria-pressed={locale === item} onClick={() => setLocale(item)}>{LANGUAGE[item]}</Button>)}</div>
      <div className="flex flex-wrap items-end gap-3">
        <div><Label htmlFor="preview-food-date">Dato for åpningstider</Label><Input id="preview-food-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <Button type="button" aria-pressed={page === 'food'} variant={page === 'food' ? 'default' : 'outline'} onClick={() => setPage('food')}>Mat og drikke</Button>
        <Button type="button" aria-pressed={page === 'hours'} variant={page === 'hours' ? 'default' : 'outline'} onClick={() => setPage('hours')}>Åpningstider</Button>
        <Button type="button" aria-pressed={device === 'mobile'} variant={device === 'mobile' ? 'default' : 'outline'} onClick={() => setDevice('mobile')}><Smartphone /> Mobil</Button>
        <Button type="button" aria-pressed={device === 'desktop'} variant={device === 'desktop' ? 'default' : 'outline'} onClick={() => setDevice('desktop')}><Monitor /> Desktop</Button>
      </div>
      <div className="rounded-xl border border-border bg-background overflow-hidden">
        <div className={device === 'mobile' ? 'mx-auto w-full max-w-[390px] border-x border-border' : 'w-full'} data-preview-device={device}>
          <FoodPreviewProvider value={{ snapshot: previewSnapshot, locale, date }}>
            <Suspense fallback={<p className="p-8">Laster forhåndsvisning …</p>}>{page === 'food' ? <FoodDrink /> : <OpeningHours />}</Suspense>
          </FoodPreviewProvider>
        </div>
      </div>
    </div>
  );
}
