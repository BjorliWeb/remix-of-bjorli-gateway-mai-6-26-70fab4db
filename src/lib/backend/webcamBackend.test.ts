import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  chroma,
  classifyLeft,
  classifyRight,
  rightFeatures,
  rightFeaturesFromImage,
} from '../../../backend/supabase/functions/_shared/webcam/rightLens';
import {
  captureTime,
  parseFrames,
  selectImages,
  type Analysis,
  type Frame,
  type Published,
} from '../../../backend/supabase/functions/_shared/webcam/select';
import { fetchWebcam } from './webcams';
import recorded from './__fixtures__/webcam-frames-202612.json';

const grid = (base64: string) => Array.from(atob(base64), (c) => c.charCodeAt(0));
const decide = (f: (typeof recorded)[number]) => classifyRight(rightFeatures(grid(f.grid), f.chroma));
const keysOf = (frames: typeof recorded) => frames.map((f) => f.key);

describe('camera 7 lens filter on recorded frames from even dates (not used for calibration)', () => {
  it('never approves the left lens or an unreadable frame, including the hardest ones', () => {
    const wrong = recorded.filter((f) => f.lens !== 'right');
    expect(wrong.length).toBeGreaterThan(25);
    expect(keysOf(wrong.filter((f) => decide(f).approved))).toEqual([]);
  });

  it('approves the snow and fog frames of 28 December that the old filter rejected', () => {
    const day = recorded.filter((f) => f.key.startsWith('20261228') && f.lens === 'right' && f.chroma >= 1);
    expect(day).toHaveLength(23);
    // 13:40 UTC is the densest fog of the day and stays rejected.
    expect(keysOf(day.filter((f) => !decide(f).approved))).toEqual(['20261228-134012-5fec2d']);
  });

  it('does not depend on the snow gun: approves the view from before it was placed', () => {
    const before = recorded.filter((f) => f.key < '20261218' && f.lens === 'right' && f.chroma >= 1);
    expect(before.length).toBeGreaterThan(5);
    expect(keysOf(before.filter((f) => !decide(f).approved))).toEqual([]);
  });

  it('rejects black-and-white night images', () => {
    const night = recorded.filter((f) => f.lens === 'right' && f.chroma < 1);
    expect(night.length).toBeGreaterThan(0);
    expect(keysOf(night.filter((f) => decide(f).approved))).toEqual([]);
  });

  it('rejects empty, dark and broken input', () => {
    const flat = (v: number) => rightFeatures(new Array(576).fill(v), 10);
    expect(classifyRight(flat(120)).approved).toBe(false);
    expect(classifyRight(flat(0)).approved).toBe(false);
    expect(classifyRight({ near: NaN, far: NaN, meanLuma: 100, chroma: 10 }).approved).toBe(false);
    const good = { near: 0.5, far: 0.5, meanLuma: 100, chroma: 10 };
    expect(classifyRight(good).approved).toBe(true);
    expect(classifyRight({ ...good, near: 0.1 }).approved).toBe(false);
    expect(classifyRight({ ...good, far: 0.1 }).approved).toBe(false);
  });

  it('reads the same features from pixels as from the recorded grid', () => {
    const f = recorded.find((r) => r.lens === 'right' && r.chroma >= 1)!;
    const g = grid(f.grid);
    const [w, h] = [320, 180];
    const rgba = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        rgba.fill(g[Math.floor(y / 10) * 32 + Math.floor(x / 10)], (y * w + x) * 4, (y * w + x) * 4 + 3);
      }
    }
    const fromPixels = rightFeaturesFromImage(rgba, w, h);
    expect(fromPixels.near).toBeCloseTo(rightFeatures(g, 0).near, 5);
    expect(chroma(rgba)).toBe(0);
    expect(chroma(rgba.map((v, i) => (i % 4 === 0 ? v / 2 : v)))).toBeGreaterThan(1);
  });
});

describe('camera 6 lens filter on recorded frames from even dates', () => {
  const left = (f: (typeof recorded)[number]) => classifyLeft(rightFeatures(grid(f.grid), f.chroma));

  it('never approves the right lens or an unreadable frame, including the hardest ones', () => {
    const wrong = recorded.filter((f) => f.lens !== 'left');
    expect(wrong.length).toBeGreaterThan(35);
    expect(keysOf(wrong.filter(left))).toEqual([]);
  });

  it('approves 20 of the 22 daylight frames of 28 December (the old filter approved 7)', () => {
    const day = recorded.filter((f) => f.key.startsWith('20261228') && f.lens === 'left' && f.chroma >= 1);
    expect(day).toHaveLength(22);
    // The last two were taken at dusk under floodlight.
    expect(keysOf(day.filter((f) => !left(f))).map((k) => k.slice(9, 13))).toEqual(['1510', '1520']);
  });

  it('needs both parts of the picture, daylight and enough light', () => {
    const good = { near: -0.5, far: -0.5, meanLuma: 100, chroma: 10 };
    expect(classifyLeft(good)).toBe(true);
    for (const bad of [{ near: -0.05 }, { far: -0.05 }, { near: NaN }, { chroma: 0 }, { meanLuma: 24 }]) {
      expect(classifyLeft({ ...good, ...bad })).toBe(false);
    }
  });
});

const frame = (hhmmss: string): Frame => ({
  key: `20261228/${hhmmss}-abcdef`,
  url: `https://assets12.webcam.io/w12/P4dKmP/20261228/${hhmmss}-abcdef.jpg`,
  localTime: '',
});
const LEFT: Omit<Analysis, 'hash'> = { left: true, right: false };
const RIGHT: Omit<Analysis, 'hash'> = { left: false, right: true };
const NEITHER: Omit<Analysis, 'hash'> = { left: false, right: false };
const published = (hhmmss: string, hash = hhmmss): Published => ({ frame_key: frame(hhmmss).key, image_hash: hash });
const analyser = (results: Record<string, Omit<Analysis, 'hash'> | null | Error>) =>
  vi.fn(async (f: Frame): Promise<Analysis | null> => {
    const id = f.key.slice(9, 15);
    const r = results[id];
    if (r instanceof Error) throw r;
    return r && { ...r, hash: id };
  });
const NOTHING = { 6: null, 7: null };

describe('choosing the images', () => {
  it('gives camera 6 the newest frame only, and camera 7 the newest right-lens frame', async () => {
    const list = ['100000', '101000', '102000'].map(frame);
    const r = await selectImages(list, null, NOTHING, analyser({ '100000': RIGHT, '101000': RIGHT, '102000': LEFT }));
    expect(r.images[6]?.frame.key).toBe(frame('102000').key);
    expect(r.images[7]?.frame.key).toBe(frame('101000').key);
    expect(r.cursor).toBe(frame('102000').key);
  });

  it('never fills camera 6 from an older frame', async () => {
    const r = await selectImages(['100000', '101000'].map(frame), null, NOTHING, analyser({ '100000': LEFT, '101000': RIGHT }));
    expect(r.images[6]).toBeUndefined();
  });

  it('keeps the approved images when no lens can be confirmed', async () => {
    const r = await selectImages([frame('101000')], frame('100000').key, { 6: published('090000'), 7: published('091000') }, analyser({ '101000': NEITHER }));
    expect(r.images).toEqual({});
    expect(r.cursor).toBe(frame('101000').key);
  });

  it('keeps camera 7 unchanged when the filter for camera 6 claims the same frame', async () => {
    const r = await selectImages([frame('101000')], null, NOTHING, analyser({ '101000': { left: true, right: true } }));
    expect(r.images[7]).toBeUndefined();
  });

  it('does not look at frames that are already checked', async () => {
    const analyse = analyser({ '101000': LEFT });
    await selectImages(['100000', '101000'].map(frame), frame('100000').key, NOTHING, analyse);
    expect(analyse).toHaveBeenCalledTimes(1);
    analyse.mockClear();
    const r = await selectImages([frame('101000')], frame('101000').key, NOTHING, analyse);
    expect(analyse).not.toHaveBeenCalled();
    expect(r.cursor).toBe(frame('101000').key);
  });

  it('keeps the old time when a frozen camera repeats the same image', async () => {
    const current = { 6: published('100000', '101000'), 7: published('090000') };
    const r = await selectImages([frame('101000')], null, current, analyser({ '101000': LEFT }));
    expect(r.images).toEqual({});
  });

  it('tries again next time when a download fails, without going back to an older image', async () => {
    const list = ['100000', '101000'].map(frame);
    const first = await selectImages(list, null, NOTHING, analyser({ '100000': RIGHT, '101000': new Error('image_http_503') }));
    expect(first).toMatchObject({ cursor: null, errors: ['image_http_503'] });
    expect(first.images[7]?.frame.key).toBe(frame('100000').key);

    const current = { 6: null, 7: published('100000') };
    const second = await selectImages(list, first.cursor, current, analyser({ '100000': RIGHT, '101000': RIGHT }));
    expect(second.images[7]?.frame.key).toBe(frame('101000').key);
    const older = await selectImages([frame('090000')], null, current, analyser({ '090000': RIGHT }));
    expect(older.images).toEqual({});
  });

  it('changes nothing at night, when webcam.io has no new frames', async () => {
    const r = await selectImages([], frame('185021').key, NOTHING, analyser({}));
    expect(r).toEqual({ images: {}, cursor: frame('185021').key, errors: [] });
  });

  it('skips a file that is not a usable image, and limits the work per run', async () => {
    const list = Array.from({ length: 12 }, (_, i) => frame(`10${String(i + 10)}00`));
    const analyse = vi.fn(async () => null);
    const r = await selectImages(list, null, NOTHING, analyse);
    expect(analyse).toHaveBeenCalledTimes(6);
    expect(analyse.mock.calls[0]).toEqual([list[11]]);
    expect(r.cursor).toBe(list[11].key);
  });
});

describe('webcam.io list', () => {
  const item = (key: string, local_time = '2026-12-28 11:10:07') => ({ key, url: `https://assets12.webcam.io/w12/P4dKmP/${key}.jpg`, local_time });

  it('sorts oldest first and stops on an unknown format or another address', () => {
    expect(parseFrames({ images: [item('20261228/101007-abcdef'), item('20261228/100007-abcdef')] }).map((f) => f.key))
      .toEqual(['20261228/100007-abcdef', '20261228/101007-abcdef']);
    expect(parseFrames({ images: [] })).toEqual([]);
    for (const bad of [
      null,
      {},
      { images: [{ key: 1 }] },
      { images: [{ ...item('20261228/101007-abcdef'), url: 'https://evil.example/20261228/101007-abcdef.jpg' }] },
      { images: [{ ...item('20261228/101007-abcdef'), key: '20261228/101007-ffffff' }] },
    ]) expect(() => parseFrames(bad)).toThrow(/^source_/);
  });

  it('trusts the capture time only when webcam.io reports the same Oslo time', () => {
    const [f] = parseFrames({ images: [item('20261228/101007-abcdef')] });
    expect(captureTime(f)?.toISOString()).toBe('2026-12-28T10:10:07.000Z');
    expect(captureTime({ ...f, localTime: '2026-12-28 10:10:07' })).toBeNull();
    const [summer] = parseFrames({ images: [item('20260701/101007-abcdef', '2026-07-01 12:10:07')] });
    expect(captureTime(summer)?.toISOString()).toBe('2026-07-01T10:10:07.000Z');
  });
});

describe('site -> webcam images', () => {
  afterEach(() => vi.unstubAllGlobals());
  const image = { imageUrl: 'https://assets12.webcam.io/w12/P4dKmP/20261228/101007-abcdef.jpg', capturedAt: null, timeSource: 'captured' };

  it('shares one request between the two cameras and never mixes them', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ 6: image, 7: null })));
    vi.stubGlobal('fetch', fetchMock);
    const [six, seven] = await Promise.all([fetchWebcam(6), fetchWebcam(7)]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(six).toEqual(image);
    expect(seven).toEqual({ imageUrl: null });
    await fetchWebcam(6);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports an HTTP error so the page keeps the image it already shows', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 502 })));
    await expect(fetchWebcam(6)).rejects.toThrow('502');
  });
});
