import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { GUIDE_ENABLED, GUIDE_STEPS, GUIDE_VIDEO_POSTER, GUIDE_VIDEO_SRC, LIFT_PASS_URL, isGuideVisible, type GuideStep } from './seasonPassGuide';

const step: GuideStep = { title: 'Velg sesongkort', text: 'Tekst', image: { src: '/a.png', alt: 'Skjermbilde' } };

describe('season pass guide activation', () => {
  it('guide is switched on with approved video', () => { expect(GUIDE_ENABLED).toBe(true); expect(isGuideVisible('no')).toBe(true); expect(isGuideVisible('en')).toBe(false); });
  it('valid steps alone never make the guide visible', () =>
    expect(isGuideVisible('no', false, [step])).toBe(false));
  it('visible only for Norwegian when enabled and valid', () => {
    expect(isGuideVisible('no', true, [step])).toBe(true);
    expect(isGuideVisible('en', true, [step])).toBe(false);
  });
  it('hidden when a step lacks alt text', () =>
    expect(isGuideVisible('no', true, [{ ...step, image: { src: '/a.png', alt: '' } }])).toBe(false));
  it('hidden when video has no source', () =>
    expect(isGuideVisible('no', true, [{ title: 't', text: 't', video: { src: '' } }])).toBe(false));
  it('buy button targets the general lift-pass selection (4862), not season passes only', () =>
    expect(LIFT_PASS_URL).toBe('https://bjorli.skiperformance.com/no/shopp#/no/buy?skugroup_id=4862'));
  it('uses the current 2026-27 video and preserves direct legacy links', () => {
    expect(GUIDE_VIDEO_SRC).toBe('/video/bjorli-heiskort-guide-2026-27.mp4');
    expect(GUIDE_VIDEO_POSTER).toBe('/video/bjorli-heiskort-guide-2026-27-poster.jpg');
    expect(GUIDE_STEPS[0].text).toContain('dagskort');
    const redirects = readFileSync(resolve(process.cwd(), 'public/_redirects'), 'utf8');
    expect(redirects).toContain('/video/bjorli-sesongkort-veiledning.mp4 ' + GUIDE_VIDEO_SRC + ' 301');
    expect(redirects).toContain('/video/bjorli-sesongkort-veiledning-poster.jpg ' + GUIDE_VIDEO_POSTER + ' 301');
  });
  it('video and poster are real files in public/, never Lovable-only /__l5e/ URLs', () => {
    const video = GUIDE_STEPS[0].video!;
    expect(video.src).toBe(GUIDE_VIDEO_SRC);
    expect(video.poster).toBe(GUIDE_VIDEO_POSTER);
    for (const url of [GUIDE_VIDEO_SRC, GUIDE_VIDEO_POSTER]) {
      expect(url).not.toContain('/__l5e/');
      const file = resolve(process.cwd(), 'public' + url);
      expect(existsSync(file)).toBe(true);
      // Cloudflare Pages rejects files over 25 MiB.
      expect(statSync(file).size).toBeLessThan(25 * 1024 * 1024);
    }
  });
});
