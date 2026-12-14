import { useState } from 'react';
import { FileText, ImageOff, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import type { FoodVenueContent } from '@/lib/food/types';
import { editorFoodImage } from '@/lib/food/editorAssets';

interface Props {
  venue: FoodVenueContent;
  onChange: (venue: FoodVenueContent) => void;
  signedDrafts: Record<string, string>;
  setSignedDraft: (source: string, url: string) => void;
}

export function FoodMediaEditor({ venue, onChange, signedDrafts, setSignedDraft }: Props) {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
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
      else onChange({ ...venue, images: venue.images.map((image) => image.id === target ? { ...image, source: data.source } : image) });
      toast({ title: target === 'pdf' ? 'Ny meny-PDF er lastet opp' : 'Nytt bilde er lastet opp', description: 'Filen ligger i den private kladden. Lagre og publiser for å gjøre endringen synlig.' });
    } catch {
      toast({ title: 'Opplastingen ble avvist', description: 'Bruk JPG, PNG, WebP eller PDF med riktig innhold og gyldig størrelse. Bilder kan være 8 MB, PDF 12 MB.', variant: 'destructive' });
    } finally { setBusy(null); }
  };
  return (
    <div className="space-y-8">
      <section aria-labelledby="food-images-heading" className="space-y-4">
        <div><h3 id="food-images-heading" className="font-display text-xl font-semibold">Bilder</h3><p className="text-sm text-muted-foreground">Nye filer overskriver aldri bilder i en publisert versjon. Alternativ tekst redigeres per språk.</p></div>
        <div className="grid sm:grid-cols-2 gap-4">
          {venue.images.length === 0 && <p className="text-sm text-muted-foreground">Dette stedet har ingen registrerte bilder.</p>}
          {venue.images.map((image) => {
            const source = editorFoodImage(image.source, signedDrafts);
            return (
              <div key={image.id} className="rounded-lg border border-border p-4 space-y-3">
                <div className="aspect-[4/3] rounded-md bg-muted flex items-center justify-center overflow-hidden">
                  {source ? <img src={source} alt={image.alt.no} className="w-full h-full object-contain" /> : <ImageOff className="text-muted-foreground" aria-label="Bildet forhåndsvises etter opplasting" />}
                </div>
                <div><Label htmlFor={`image-alt-${image.id}`}>Alternativ tekst på norsk</Label><Input id={`image-alt-${image.id}`} value={image.alt.no} onChange={(e) => onChange({ ...venue, images: venue.images.map((item) => item.id === image.id ? { ...item, alt: { ...item.alt, no: e.target.value } } : item) })} /></div>
                <div><Label htmlFor={`image-upload-${image.id}`}>Erstat bilde</Label><Input id={`image-upload-${image.id}`} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy !== null} onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file, image.id); e.target.value = ''; }} /></div>
              </div>
            );
          })}
        </div>
      </section>
      <section aria-labelledby="food-pdf-heading" className="rounded-lg border border-border p-4 space-y-4">
        <div><h3 id="food-pdf-heading" className="font-display text-xl font-semibold">Meny-PDF</h3><p className="text-sm text-muted-foreground">PDF-en er et eget dokument. Innhold hentes ikke ut automatisk, og priser eller allergener overføres ikke til nettmenyen.</p></div>
        {venue.menuPdf?.startsWith('/') ? <Button variant="outline" asChild><a href={venue.menuPdf} target="_blank" rel="noreferrer"><FileText /> Åpne publisert PDF</a></Button> : venue.menuPdf ? <p className="text-sm font-medium">En ny PDF ligger i kladden og publiseres med en unik adresse.</p> : <p className="text-sm text-muted-foreground">Ingen PDF registrert.</p>}
        <div><Label htmlFor="food-menu-pdf">Last opp ny PDF</Label><Input id="food-menu-pdf" type="file" accept="application/pdf,.pdf" disabled={busy !== null} onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file, 'pdf'); e.target.value = ''; }} /></div>
        {busy && <p className="flex items-center gap-2 text-sm" role="status"><Loader2 className="animate-spin" /> Kontrollerer og laster opp …</p>}
        {busy === null && <p className="text-xs text-muted-foreground flex items-center gap-2"><Upload className="h-4 w-4" /> Maks 12 MB for PDF og 8 MB for bilder.</p>}
      </section>
    </div>
  );
}
