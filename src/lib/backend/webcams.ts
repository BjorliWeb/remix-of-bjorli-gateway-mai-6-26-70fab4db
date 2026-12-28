import { functionUrl } from './config';

export interface WebcamMeta {
  imageUrl: string | null;
  capturedAt?: string | null;
  timeSource?: 'captured' | 'fetched';
}

let pending: Promise<Record<string, WebcamMeta | null>> | null = null;

/** The approved image for one camera. Both cameras on the page share one request. */
export async function fetchWebcam(cam: 6 | 7): Promise<WebcamMeta> {
  pending ??= fetch(functionUrl('get-webcams'))
    .then((res) => {
      if (!res.ok) throw new Error(`webcams ${res.status}`);
      return res.json();
    })
    .finally(() => {
      pending = null;
    });
  return (await pending)[cam] ?? { imageUrl: null };
}
