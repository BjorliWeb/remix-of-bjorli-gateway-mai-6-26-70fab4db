import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import type { FoodMenuItem, FoodVenueContent } from '@/lib/food/types';
import { FOOD_LOCALES } from '@/lib/food/types';

const ALLERGENS = [
  ['gluten', 'Gluten'], ['milk', 'Melk'], ['egg', 'Egg'], ['fish', 'Fisk'], ['shellfish', 'Skalldyr'],
  ['nuts', 'Nøtter'], ['peanuts', 'Peanøtter'], ['soy', 'Soya'], ['celery', 'Selleri'], ['mustard', 'Sennep'],
  ['sesame', 'Sesam'], ['sulfites', 'Sulfitter'], ['lupin', 'Lupin'], ['molluscs', 'Bløtdyr'],
] as const;

interface Props { venue: FoodVenueContent; onChange: (venue: FoodVenueContent) => void }

export function FoodMenuEditor({ venue, onChange }: Props) {
  const sorted = [...venue.menu].sort((a, b) => a.position - b.position);
  const updateItem = (id: string, patch: Partial<FoodMenuItem>) => onChange({ ...venue, menu: venue.menu.map((item) => item.id === id ? { ...item, ...patch } : item) });
  const move = (item: FoodMenuItem, amount: number) => {
    const index = sorted.findIndex((entry) => entry.id === item.id);
    const other = sorted[index + amount];
    if (!other) return;
    onChange({ ...venue, menu: venue.menu.map((entry) => entry.id === item.id ? { ...entry, position: other.position } : entry.id === other.id ? { ...entry, position: item.position } : entry) });
  };
  const add = () => {
    const id = crypto.randomUUID();
    const translations = Object.fromEntries(FOOD_LOCALES.map((locale) => [locale, { name: '', description: '' }])) as FoodMenuItem['translations'];
    onChange({ ...venue, menu: [...venue.menu, { id, position: sorted.length ? sorted[sorted.length - 1].position + 1 : 0, visible: false, priceNok: 0, allergens: [], translations }] });
  };
  return (
    <section className="space-y-6" aria-labelledby="food-menu-heading" data-quick-section="menu">
      <h3 id="food-menu-heading" className="font-display text-xl font-semibold">Meny og priser</h3>
      <div role="note" className="rounded-lg border border-secondary/40 bg-secondary/10 p-4 text-sm leading-relaxed">
        Nettmeny og meny-PDF sammenlignes ikke automatisk. Etter en endring må du kontrollere begge. Allergenfakta endres aldri når du endrer pris.
      </div>
      {sorted.length === 0 && <p className="text-muted-foreground">Ingen nettmeny er registrert. Du kan fortsatt administrere meny-PDF under Bilder og dokumenter.</p>}
      {sorted.map((item, index) => (
        <fieldset key={item.id} className="rounded-lg border border-border p-4 space-y-4" data-menu-item={item.id}>
          <legend className="px-2 font-semibold">{item.translations.no.name || 'Nytt menypunkt'}</legend>
          <div className="grid md:grid-cols-2 gap-4">
            <div><Label htmlFor={`${item.id}-name`}>Navn på norsk</Label><Input id={`${item.id}-name`} {...(index === 0 ? { 'data-quick-focus': '' } : {})} value={item.translations.no.name} onChange={(e) => updateItem(item.id, { translations: { ...item.translations, no: { ...item.translations.no, name: e.target.value } } })} /></div>
            <div><Label htmlFor={`${item.id}-price`}>Pris i NOK</Label><Input id={`${item.id}-price`} type="number" inputMode="numeric" min={0} max={1000000} step={1} value={item.priceNok} onChange={(e) => updateItem(item.id, { priceNok: Number(e.target.value) })} /><p className="text-xs text-muted-foreground mt-1">Samme pris brukes på alle seks språk.</p></div>
          </div>
          <div><Label htmlFor={`${item.id}-description`}>Beskrivelse på norsk</Label><Textarea id={`${item.id}-description`} rows={3} value={item.translations.no.description} onChange={(e) => updateItem(item.id, { translations: { ...item.translations, no: { ...item.translations.no, description: e.target.value } } })} /></div>
          <fieldset><legend className="text-sm font-medium mb-2">Bekreftede allergener</legend><div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3">{ALLERGENS.map(([code, label]) => <label key={code} className="flex min-h-10 items-center gap-2 text-sm"><Checkbox checked={item.allergens.includes(code)} onCheckedChange={(checked) => updateItem(item.id, { allergens: checked === true ? [...item.allergens, code] : item.allergens.filter((value) => value !== code) })} />{label}</label>)}</div></fieldset>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-11 items-center gap-2 text-sm mr-auto"><Checkbox checked={item.visible} onCheckedChange={(checked) => updateItem(item.id, { visible: checked === true })} /> Vis på nettmenyen</label>
            <Button type="button" variant="outline" size="icon" disabled={index === 0} onClick={() => move(item, -1)} aria-label={`Flytt ${item.translations.no.name} opp`}><ArrowUp /></Button>
            <Button type="button" variant="outline" size="icon" disabled={index === sorted.length - 1} onClick={() => move(item, 1)} aria-label={`Flytt ${item.translations.no.name} ned`}><ArrowDown /></Button>
          </div>
        </fieldset>
      ))}
      <Button type="button" variant="outline" onClick={add} {...(sorted.length === 0 ? { 'data-quick-focus': '' } : {})}><Plus /> Legg til menypunkt</Button>
    </section>
  );
}
