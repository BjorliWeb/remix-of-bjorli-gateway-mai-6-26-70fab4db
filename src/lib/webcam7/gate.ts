// Webcam 7 is visible only in Lovable previews and local dev until the owner
// approves activation. bjorli.no (Cloudflare Pages) never matches these hosts.
export const WEBCAM7_ENABLED_IN_PRODUCTION = false;

const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const PREVIEW_SUFFIXES = ['.lovable.app', '.gpt-eng.com', '.gptengineer.run'];

export function isWebcam7PreviewHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1') return true;
  if (h.endsWith('.lovableproject.com') || h.endsWith('.lovableproject-dev.com')) return true;
  const first = h.split('.')[0];
  return PREVIEW_LABEL.test(first) && PREVIEW_SUFFIXES.some((s) => h.endsWith(s));
}

export function webcam7Visible(hostname: string): boolean {
  return WEBCAM7_ENABLED_IN_PRODUCTION || isWebcam7PreviewHost(hostname);
}

/** "Bildet er fra" only for a verified capture time; otherwise "Hentet". Europe/Oslo. */
export function formatWebcam7Time(
  iso: string,
  timeSource: 'captured' | 'fetched',
  labels: { captured: string; fetched: string },
  locale: string,
  now = new Date(),
): string | null {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return null;
  const tz = 'Europe/Oslo';
  const time = t.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: tz });
  const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: tz });
  const date = day(t) === day(now) ? '' : ` ${t.toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: tz })}`;
  return `${timeSource === 'captured' ? labels.captured : labels.fetched} ${time}${date}`;
}
