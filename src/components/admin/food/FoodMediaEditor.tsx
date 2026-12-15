import { useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, FileText, ImagePlus, Loader2, RotateCcw, Star, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import type { FoodImage, FoodVenueContent } from '@/lib/food/types';
import { FOOD_LOCALES } from '@/lib/food/types';
import type { Locale } from '@/i18n/locales/types';
import { editorFoodImage, isFixedSlotImage, isMenuPreviewImage } from '@/lib/food/editorAssets';

interface Props {
  venue: FoodVenueContent;
  onChange: (venue: FoodVenueContent) => void;
  signedDrafts: Record<string, string>;
  setSignedDraft: (source: string, url: string) => void;
}
const LANGUAGE: Record<Locale, string> = { no: 'Norsk', en: 'Engelsk', de: 'Tysk', nl: 'Nederlandsk', da: 'Dansk', sv: 'Svensk' };
const emptyAlt = (): Record<Locale, string> => ({ no: '', en: '', de: '', nl: '', da: '', sv: '' });

/** Native file inputs show browser-language text; this hides them behind Norwegian buttons. */
function FilePicker({ id, label, accept, disabled, onFile, icon, quickFocus = false }: { id: string; label: string; accept: string; disabled: boolean; onFile: (file: File) => void; icon: ReactNode; quickFocus?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-3">
      <input ref={ref} id={id} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden="true" disabled={disabled}
        onChange={(e) => { const file = e.target.files?.[0]; if (file) { setName(file.name); onFile(file); } e.target.value = ''; }} />
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => ref.current?.click()} {...(quickFocus ? { 'data-quick-focus': '' } : {})}>{icon} {label}</Button>
      <span className="text-xs text-muted-foreground" aria-live="polite">{name || 'Ingen fil valgt'}</span>
    </div>
  );
}

export function FoodMediaEditor({ venue, onChange, signedDrafts, setSignedDraft }: Props) {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [altLocale, setAltLocale] = useState<Locale>('no');
  const [preview, setPreview] = useState<FoodImage | null>(null);
  const gallery = venue.images.filter((image) => !isMenuPreviewImage(image));
  const menuPreview = venue.images.find(isMenuPreviewImage);
  const setGallery = (next: FoodImage[]) => onChange({ ...venue, images: menuPreview ? [...next, menuPreview] : next });
  const update = (id: string, patch: Partial<FoodImage>) => setGallery(gallery.map((item) => item.id === id ? { ...item, ...patch } : item));
  const move = (index: number, delta: number) => {
    const next = [...gallery]; const [item] = next.splice(index, 1); next.splice(index + delta, 0, item); setGallery(next);
  };
  const upload = async (file: File, target: string) => {
    setBusy(target);
    try {
      const form = new FormData();
      form.append('file', file);
      const { data, error } = await supabase.functions.invoke('food-media', { body: form });
      if (error) throw error;
      if (!data?.source) throw new Error('missing_media_response');
      if (data.previewUrl) setSignedDraft(data.source, data.previewUrl);
      if (target === 'pdf') onChange({ ...venue, menuPdf: data.source, menuPdfLanguages: ['no'] });
      else if (target === 'new') setGallery([...gallery, { id: `bilde-${crypto.randomUUID().slice(0, 8)}`, source: data.source, alt: emptyAlt() }]);
      else setGallery(gallery.map((image) => image.id === target ? { ...image, source: data.source, hidden: false } : image));
      toast({ title: target === 'pdf' ? 'Ny meny er lastet opp' : 'Bildet er lastet opp', description: 'Filen er bare synlig for redaktører til du lagrer og publiserer. Tidligere filer beholdes.' });
    } catch {
      toast({ title: 'Filen kunne ikke lastes opp', description: 'Bruk et bilde (JPG, PNG eller WebP, maks 8 MB) eller en PDF (maks 12 MB).', variant: 'destructive' });
    } finally { setBusy(null); }
  };
  const previewSource = preview ? editorFoodImage(preview.source, signedDrafts) : null;
  return (
    <div className="space-y-8">
      <section aria-labelledby="food-images-heading" className="space-y-4" data-quick-section="image">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h3 id="food-images-heading" className="font-display text-xl font-semibold">Bilder</h3><p className="text-sm text-muted-foreground">Det første bildet er hovedbildet. Nye bilder erstatter aldri filer som allerede er publisert.</p></div>
          <FilePicker id="image-upload-new" quickFocus label="Legg til bilde" icon={<ImagePlus />} accept="image/jpeg,image/png,image/webp" disabled={busy !== null} onFile={(file) => void upload(file, 'new')} />
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Språk for alternativ tekst">
          <span className="text-sm">Alternativ tekst:</span>
          {FOOD_LOCALES.map((locale) => <Button key={locale} type="button" size="sm" variant={altLocale === locale ? 'default' : 'outline'} aria-pressed={altLocale === locale} onClick={() => setAltLocale(locale)}>{LANGUAGE[locale]}</Button>)}
        </div>
        {gallery.length === 0 && (
          <div className="rounded-lg border border-dashed border-border p-6 text-center space-y-3">
            <ImagePlus className="mx-auto text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">Dette stedet har ikke noe bilde ennå.</p>
          </div>
        )}
        <ol className="grid sm:grid-cols-2 gap-4">
          {gallery.map((image, index) => {
            const source = editorFoodImage(image.source, signedDrafts);
            return (
              <li key={image.id} className="rounded-lg border border-border p-4 space-y-3" data-image-id={image.id}>
                <div className="relative aspect-[4/3] rounded-md bg-muted flex items-center justify-center overflow-hidden">
                  {source ? <img src={source} alt={image.alt.no} className="w-full h-full object-cover" /> : <span className="text-sm text-muted-foreground px-4 text-center">Bildet vises etter at det er lastet opp på nytt</span>}
                  {index === 0 && <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">Hovedbilde</span>}
                </div>
                <div><Label htmlFor={`image-alt-${image.id}`}>Alternativ tekst ({LANGUAGE[altLocale].toLowerCase()})</Label><Input id={`image-alt-${image.id}`} value={image.alt[altLocale]} onChange={(e) => setGallery(gallery.map((item) => item.id === image.id ? { ...item, alt: { ...item.alt, [altLocale]: e.target.value } } : item))} /></div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" disabled={!source} onClick={() => setPreview(image)}><Eye /> Forhåndsvis</Button>
                  {index > 0 && <Button type="button" size="sm" variant="outline" onClick={() => move(index, -index)}><Star /> Velg som hovedbilde</Button>}
                  <Button type="button" size="icon" variant="outline" disabled={index === 0} aria-label={`Flytt ${image.alt.no || 'bildet'} opp`} onClick={() => move(index, -1)}><ArrowUp /></Button>
                  <Button type="button" size="icon" variant="outline" disabled={index === gallery.length - 1} aria-label={`Flytt ${image.alt.no || 'bildet'} ned`} onClick={() => move(index, 1)}><ArrowDown /></Button>
                </div>
                <FilePicker id={`image-upload-${image.id}`} label="Erstatt bilde" icon={<Upload />} accept="image/jpeg,image/png,image/webp" disabled={busy !== null} onFile={(file) => void upload(file, image.id)} />
                {image.hidden && <p className="text-sm font-medium" role="status">Skjult – bildet og plassen vises ikke på nettsiden.</p>}
                {isFixedSlotImage(image) ? (
                  <div className="flex flex-wrap gap-2">
                    {image.hidden
                      ? <Button type="button" size="sm" variant="outline" onClick={() => update(image.id, { hidden: false })}><Eye /> Vis bildet igjen</Button>
                      : <Button type="button" size="sm" variant="outline" onClick={() => update(image.id, { hidden: true })}><EyeOff /> Skjul fra nettsiden</Button>}
                    {image.source !== `builtin:${image.id}` && <Button type="button" size="sm" variant="outline" onClick={() => update(image.id, { source: `builtin:${image.id}`, hidden: false })}><RotateCcw /> Gjenopprett originalbildet</Button>}
                  </div>
                ) : (
                  <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => setGallery(gallery.filter((item) => item.id !== image.id))}><Trash2 /> Fjern bilde</Button>
                )}
              </li>
            );
          })}
        </ol>
        <p className="text-xs text-muted-foreground">Bilder med fast plass på nettsiden kan erstattes, skjules eller gjenopprettes til originalen. Et skjult bilde vises ikke, heller ikke originalen. Filer slettes aldri.</p>
      </section>
      <section aria-labelledby="food-pdf-heading" className="rounded-lg border border-border p-4 space-y-4" data-quick-section="pdf">
        <div><h3 id="food-pdf-heading" className="font-display text-xl font-semibold">Meny-PDF</h3><p className="text-sm text-muted-foreground">PDF-en er et eget dokument. Priser og allergener i nettmenyen endres ikke av PDF-en.</p></div>
        {menuPreview && <p className="text-sm text-muted-foreground">Nettsiden viser et lite bilde av menyens forside ved lenken. Det følger menyen og er ikke et vanlig bilde.</p>}
        {venue.menuPdf?.startsWith('/') ? <Button variant="outline" asChild><a href={venue.menuPdf} target="_blank" rel="noreferrer"><FileText /> Åpne publisert meny</a></Button> : venue.menuPdf ? <p className="text-sm font-medium">En ny meny ligger i kladden og får en egen adresse når den publiseres.</p> : <p className="text-sm text-muted-foreground">Ingen meny-PDF registrert.</p>}
        <FilePicker id="food-menu-pdf" quickFocus label={venue.menuPdf ? 'Last opp ny meny' : 'Velg PDF'} icon={<FileText />} accept="application/pdf,.pdf" disabled={busy !== null} onFile={(file) => void upload(file, 'pdf')} />
        {busy && <p className="flex items-center gap-2 text-sm" role="status"><Loader2 className="animate-spin" /> Kontrollerer og laster opp …</p>}
      </section>
      <Dialog open={preview !== null} onOpenChange={(open) => { if (!open) setPreview(null); }}>
        <DialogContent className="max-w-3xl"><DialogTitle>Forhåndsvisning av bilde</DialogTitle>{previewSource && <img src={previewSource} alt={preview?.alt.no ?? ''} className="w-full rounded-md" />}<p className="text-sm text-muted-foreground">{preview?.alt.no || 'Mangler alternativ tekst på norsk.'}</p></DialogContent>
      </Dialog>
    </div>
  );
}
