// Which webcam.io frame each camera shows. No I/O, so the rules can be tested.
//
// webcam.io mixes both lenses in one list. Camera 6 (left lens) looks at the
// newest frame only. Camera 7 (right lens) takes the newest approved frame among
// those not checked yet. Without a new approved frame a camera keeps its image.

export interface Frame {
  key: string; // yyyymmdd/hhmmss-xxxxxx in UTC, so text order is time order
  url: string;
  localTime: string;
}

export interface Analysis {
  hash: string;
  left: boolean;
  right: boolean;
}

export interface Published {
  frame_key: string;
  image_hash: string;
}

export type Cam = 6 | 7;

export interface Selection {
  images: Partial<Record<Cam, { frame: Frame; hash: string }>>;
  /** Newest checked frame. Unchanged after a failed download, so the next run tries again. */
  cursor: string | null;
  errors: string[];
}

const MAX_FRAMES_PER_RUN = 6; // one hour of uploads

const URL_RE = /^https:\/\/assets\d+\.webcam\.io\/w\d+\/P4dKmP\/(\d{8}\/\d{6}-[0-9a-f]{6})\.jpg$/;

/**
 * Validates the image list and sorts it oldest first. Throws on an unknown format.
 * An empty list is normal: webcam.io uploads nothing at night.
 */
export function parseFrames(body: unknown): Frame[] {
  const list = (body as { images?: unknown } | null)?.images;
  if (!Array.isArray(list)) throw new Error('source_format_unknown');
  return list
    .map((it) => {
      if (typeof it?.url !== 'string' || it.url.match(URL_RE)?.[1] !== it.key) throw new Error('source_format_unknown');
      return { key: it.key, url: it.url, localTime: String(it.local_time ?? '') };
    })
    .sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** The key holds UTC. It is trusted only when webcam.io reports the same time in Oslo. */
export function captureTime(frame: Frame): Date | null {
  const [, y, mo, d, h, mi, s] = frame.key.match(/^(\d{4})(\d\d)(\d\d)\/(\d\d)(\d\d)(\d\d)/) ?? [];
  const at = new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}Z`);
  if (Number.isNaN(at.getTime())) return null;
  return at.toLocaleString('sv-SE', { timeZone: 'Europe/Oslo' }) === frame.localTime ? at : null;
}

/**
 * `analyse` returns null for a file that can never be used, and throws when the
 * download should be tried again.
 */
export async function selectImages(
  list: Frame[],
  cursor: string | null,
  current: Record<Cam, Published | null>,
  analyse: (frame: Frame) => Promise<Analysis | null>,
): Promise<Selection> {
  const newestFirst = list.filter((f) => !cursor || f.key > cursor).reverse().slice(0, MAX_FRAMES_PER_RUN);
  const images: Selection['images'] = {};
  const errors: string[] = [];

  // The same image again means a frozen camera: keep the original time.
  const isNew = (cam: Cam, frame: Frame, hash: string) =>
    !current[cam] || (frame.key > current[cam].frame_key && hash !== current[cam].image_hash);

  for (const frame of newestFirst) {
    let result: Analysis | null;
    try {
      result = await analyse(frame);
    } catch (e) {
      errors.push(e instanceof Error ? e.message.slice(0, 200) : 'unknown_error');
      continue;
    }
    if (!result) continue;
    const { hash, left, right } = result;
    if (left && frame === newestFirst[0] && isNew(6, frame, hash)) images[6] = { frame, hash };
    if (right && !left) {
      if (isNew(7, frame, hash)) images[7] = { frame, hash };
      break; // older frames can no longer change anything
    }
  }

  return { images, cursor: errors.length ? cursor : (newestFirst[0]?.key ?? cursor), errors };
}
