import { lazy, Suspense, useMemo, useState } from 'react';
import { Smartphone, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FoodPreviewProvider } from '@/lib/food/previewContext';
import type { FoodSnapshot, FoodVenueContent } from '@/lib/food/types';
import type { Locale } from '@/i18n/locales/types';
import { FOOD_LOCALES } from '@/lib/food/types';

const FoodDrink = lazy(() => import('@/pages/FoodDrink'));
const OpeningHours = lazy(() => import('@/pages/OpeningHours'));
const LANGUAGE: Record<Locale, string> = { no: 'Norsk', en: 'English', de: 'Deutsch', nl: 'Nederlands', da: 'Dansk', sv: 'Svenska' };

export function FoodPreview({ snapshot, venue }: { snapshot: FoodSnapshot; venue: FoodVenueContent }) {
  const [locale, setLocale] = useState<Locale>('no');
  const [date, setDate] = useState('2026-12-27');
  const [device, setDevice] = useState<'mobile' | 'desktop'>('desktop');
  const [page, setPage] = useState<'food' | 'hours'>('food');
  const previewSnapshot = useMemo<FoodSnapshot>(() => ({ ...snapshot, venues: snapshot.venues.map((item) => item.slug === venue.slug ? venue : item) }), [snapshot, venue]);
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-secondary/40 bg-secondary/10 p-4 text-sm font-medium" role="note">Forhåndsvisning av upublisert innhold. Bare denne kladden vises; ingenting er publisert eller bygget.</div>
      <div className="flex flex-wrap gap-2" aria-label="Velg språk for forhåndsvisning">{FOOD_LOCALES.map((item) => <Button key={item} type="button" size="sm" variant={locale === item ? 'default' : 'outline'} aria-pressed={locale === item} onClick={() => setLocale(item)}>{LANGUAGE[item]}</Button>)}</div>
      <div className="flex flex-wrap items-end gap-3">
        <div><Label htmlFor="preview-food-date">Dato for åpningstider</Label><Input id="preview-food-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <Button type="button" variant={page === 'food' ? 'default' : 'outline'} onClick={() => setPage('food')}>Mat og drikke</Button>
        <Button type="button" variant={page === 'hours' ? 'default' : 'outline'} onClick={() => setPage('hours')}>Åpningstider</Button>
        <Button type="button" variant={device === 'mobile' ? 'default' : 'outline'} onClick={() => setDevice('mobile')}><Smartphone /> Mobil</Button>
        <Button type="button" variant={device === 'desktop' ? 'default' : 'outline'} onClick={() => setDevice('desktop')}><Monitor /> Desktop</Button>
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
