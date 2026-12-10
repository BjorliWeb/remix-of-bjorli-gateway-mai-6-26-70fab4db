import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { usePageCopy } from '@/i18n/usePageCopy';
import type { Locale } from '@/i18n/locales/types';
import { formatWebcam7Time } from '@/lib/webcam7/gate';
import testImage from '@/assets/webcam7-testbilde-hoyre.jpg.asset.json';

/**
 * Webcam 7 (chair-lift top station, RIGHT lens). Same card as webcam 6, but its
 * own image, time and cache version. Never falls back to webcam 6's image.
 * PREVIEW ONLY: the backend part is not activated, so the preview shows a
 * clearly labelled test frame (or the waiting text with ?webcam7=venter).
 */
const META_URL = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/webcam6-image?cam=7`;
const POLL_MS = 5 * 60_000;

const COPY: Record<Locale, { title: string; alt: string; waiting: string; captured: string; fetched: string; test: string; large: string; dateLocale: string }> = {
  no: { title: 'Webkamera 7 Stolheis toppstasjon', alt: 'Webkamera 7, høyre linse ved stolheisens toppstasjon: utsikt over dalen', waiting: 'Venter på bilde fra høyre linse', captured: 'Bildet er fra kl.', fetched: 'Hentet kl.', test: 'Testbilde 10.12 kl. 11.10 – forhåndsvisning', large: 'Vis stor versjon', dateLocale: 'nb-NO' },
  en: { title: 'Webcam 7: chairlift top station', alt: 'Webcam 7, right lens at the chairlift top station: view over the valley', waiting: 'Waiting for an image from the right lens', captured: 'Image from', fetched: 'Fetched at', test: 'Test image 10 Dec 11:10 – preview', large: 'Show large version', dateLocale: 'en-GB' },
  de: { title: 'Webcam 7 Bergstation Sessellift', alt: 'Webcam 7, rechte Linse an der Bergstation des Sessellifts: Blick über das Tal', waiting: 'Warten auf ein Bild der rechten Linse', captured: 'Bild von', fetched: 'Abgerufen um', test: 'Testbild 10.12. 11:10 – Vorschau', large: 'Große Ansicht', dateLocale: 'de-DE' },
  nl: { title: 'Webcam 7 Bergstation stoeltjeslift', alt: 'Webcam 7, rechterlens bij het bergstation van de stoeltjeslift: uitzicht over het dal', waiting: 'Wachten op een beeld van de rechterlens', captured: 'Beeld van', fetched: 'Opgehaald om', test: 'Testbeeld 10 dec 11:10 – voorbeeld', large: 'Grote weergave', dateLocale: 'nl-NL' },
  da: { title: 'Webkamera 7 Stoleliftens topstation', alt: 'Webkamera 7, højre linse ved stoleliftens topstation: udsigt over dalen', waiting: 'Venter på billede fra højre linse', captured: 'Billedet er fra kl.', fetched: 'Hentet kl.', test: 'Testbillede 10.12 kl. 11.10 – forhåndsvisning', large: 'Vis stor version', dateLocale: 'da-DK' },
  sv: { title: 'Webbkamera 7 Stolliftens toppstation', alt: 'Webbkamera 7, höger lins vid stolliftens toppstation: utsikt över dalen', waiting: 'Väntar på bild från höger lins', captured: 'Bilden är från kl.', fetched: 'Hämtad kl.', test: 'Testbild 10.12 kl. 11.10 – förhandsvisning', large: 'Visa stor version', dateLocale: 'sv-SE' },
};

interface Meta {
  imageUrl: string | null;
  capturedAt?: string | null;
  timeSource?: 'captured' | 'fetched';
  test?: boolean;
}

type Mode = 'test' | 'waiting' | 'live';

const modeFromUrl = (): Mode => {
  const v = new URLSearchParams(window.location.search).get('webcam7');
  return v === 'venter' ? 'waiting' : v === 'live' ? 'live' : 'test';
};

const Webcam7Image = ({ onInteract }: { onInteract?: () => void }) => {
  const c = usePageCopy(COPY);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [failed, setFailed] = useState(false);
  const interactedRef = useRef(false);

  useEffect(() => {
    const mode = modeFromUrl();
    if (mode === 'test') {
      setMeta({ imageUrl: testImage.url, capturedAt: '2026-12-10T10:10:07Z', timeSource: 'captured', test: true });
      return;
    }
    if (mode === 'waiting') {
      setMeta({ imageUrl: null });
      return;
    }
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(META_URL);
        if (!res.ok) throw new Error(String(res.status));
        const next = (await res.json()) as Meta;
        if (!active) return;
        setMeta((prev) => (prev?.imageUrl === next.imageUrl ? prev : next));
        setFailed(false);
      } catch {
        if (active) setMeta((prev) => prev ?? { imageUrl: null });
      }
    };
    load();
    const id = window.setInterval(load, POLL_MS);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  const handleInteract = () => {
    if (interactedRef.current || !onInteract) return;
    interactedRef.current = true;
    onInteract();
  };

  const showImage = !!meta?.imageUrl && !failed;
  const time =
    showImage && meta?.capturedAt
      ? formatWebcam7Time(meta.capturedAt, meta.timeSource === 'captured' ? 'captured' : 'fetched', c, c.dateLocale)
      : null;

  return (
    <article
      className="bg-card rounded-2xl overflow-hidden border border-border shadow-md flex flex-col"
      aria-label={`Webkamera: ${c.title}`}
      data-testid="webcam7-card"
    >
      <div
        className="relative aspect-[16/7] w-full max-w-full overflow-hidden bg-muted"
        onPointerDown={onInteract ? handleInteract : undefined}
      >
        {showImage ? (
          <a
            href={meta!.imageUrl!}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute inset-0 block"
            aria-label={`${c.large}: ${c.title}`}
          >
            <img
              src={meta!.imageUrl!}
              alt={c.alt}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
              decoding="async"
              onError={() => setFailed(true)}
            />
          </a>
        ) : null}
        {showImage && meta?.test ? (
          <p className="pointer-events-none absolute left-2 top-2 rounded bg-foreground px-2 py-1 text-xs font-semibold uppercase tracking-wide text-background">
            {c.test}
          </p>
        ) : null}
        {!showImage && meta ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-muted-foreground" role="status">
            <Camera className="mb-2 h-8 w-8 opacity-60" aria-hidden="true" />
            <p className="text-sm">{c.waiting}</p>
          </div>
        ) : null}
      </div>
      <div className="min-h-14 px-4 py-2 flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-semibold leading-5 text-foreground">{c.title}</h3>
        {time ? <p className="text-xs text-muted-foreground">{time}</p> : null}
      </div>
    </article>
  );
};

export default Webcam7Image;
