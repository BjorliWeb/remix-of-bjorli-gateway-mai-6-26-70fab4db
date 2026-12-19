import { describe, expect, it } from 'vitest';
import { classifyRight, RIGHT_THRESHOLDS, type RightFeatures } from './rightLens';
import { classifyRight as classifyDeployedRight, RIGHT_THRESHOLDS as DEPLOYED_THRESHOLDS } from '../../../supabase/functions/_shared/webcam7/rightLens';
import { THRESHOLDS as LEFT_THRESHOLDS } from '../../../supabase/functions/webcam6-refresh/lensFilter';
import { EMPTY_STATE, runBatch, planRun, applyOutcome, type Outcome, type SourceItem } from './processor';
import tuning from './__fixtures__/tuning-20261209-10.json';
import testSet from './__fixtures__/test-20261203-08.json';

type Row = RightFeatures & { key: string; label: string };

const item = (hhmmss: string, day = '20261210'): SourceItem => ({
  key: `${day}/${hhmmss}-abcdef`,
  url: `https://assets12.webcam.io/w12/P4dKmP/${day}/${hhmmss}-abcdef.jpg`,
});
const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);
const right = (hash: string, path = `p-${hash}`): Outcome => ({
  kind: 'right', hash, path, capturedAt: '2026-12-10T10:00:00Z', timeSource: 'captured',
});
const left = (hash: string): Outcome => ({ kind: 'not_right', hash, reason: 'roof_present' });

describe('right-lens filter on recorded frames', () => {
  const clearRight: RightFeatures = { scoreLeft: 0, scoreRight: 0.4, roofRatio: 1, meanLuma: 110, poleX: 0.01, poleContrast: 0.05 };
  it('uses the same darkness floor as the left lens, without weakening lens identification', () => {
    expect(RIGHT_THRESHOLDS.minMeanLuma).toBe(LEFT_THRESHOLDS.minMeanLuma);
    expect(classifyRight({ ...clearRight, meanLuma: 25 }).approved).toBe(true);
    expect(classifyRight({ ...clearRight, meanLuma: 24.99 })).toEqual({ approved: false, reason: 'too_dark' });
  });
  it('does not reject positively identified right frames for bright snow or high luminance alone', () => {
    expect(classifyRight({ ...clearRight, roofRatio: 1.68, meanLuma: 180 }).approved).toBe(true);
    expect(classifyRight({ ...clearRight, roofRatio: Infinity }).approved).toBe(false);
    expect(classifyRight({ ...clearRight, roofRatio: NaN }).approved).toBe(false);
  });
  it('accepts the recorded 19 December 11:30 Oslo right frame previously rejected for snow contrast', () => {
    expect(classifyRight({ scoreLeft: 0.09404770893396854, scoreRight: 0.2633234578259413,
      roofRatio: 1.4913683501124784, meanLuma: 117.8216178591581,
      poleX: 0.00875, poleContrast: 0.13211065935371463 })).toEqual({ approved: true, reason: 'right_lens' });
  });
  it('keeps ambiguous structure and missing poles rejected', () => {
    expect(classifyRight({ ...clearRight, scoreRight: 0.19 }).approved).toBe(false);
    expect(classifyRight({ ...clearRight, scoreLeft: 0.3 }).approved).toBe(false);
    expect(classifyRight({ ...clearRight, poleX: 0.07875 }).approved).toBe(false);
  });
  it('keeps the deployed filter identical to the tested copy', () => {
    expect(DEPLOYED_THRESHOLDS).toEqual(RIGHT_THRESHOLDS);
    for (const row of [...tuning, ...testSet, clearRight, { ...clearRight, meanLuma: 25 },
      { ...clearRight, roofRatio: 1.68 }, { ...clearRight, roofRatio: Infinity }]) {
      expect(classifyDeployedRight(row)).toEqual(classifyRight(row));
    }
  });
  const evaluate = (rows: Row[]) => {
    const r = { rightOk: 0, rightMissed: 0, falseApprovals: [] as string[] };
    for (const row of rows) {
      const ok = classifyRight(row).approved;
      if (row.label === 'right') ok ? r.rightOk++ : r.rightMissed++;
      else if (ok) r.falseApprovals.push(row.key);
    }
    return r;
  };
  it('never approves a left-lens or dark frame in the tuning set', () => {
    expect(evaluate(tuning as Row[]).falseApprovals).toEqual([]);
  });
  it('never approves a left-lens frame in the separate test set', () => {
    const r = evaluate(testSet as Row[]);
    expect(r.falseApprovals).toEqual([]);
    expect(r.rightOk).toBeGreaterThan(0);
  });
  it('"not left" alone is not enough: no pole means rejected', () => {
    const d = classifyRight({ scoreLeft: 0, scoreRight: 0.4, roofRatio: 1, meanLuma: 110, poleX: 0.08, poleContrast: 0.05 });
    expect(d).toEqual({ approved: false, reason: 'pole_not_found' });
  });
  it('dark roof present is rejected even with a high right score', () => {
    expect(classifyRight({ scoreLeft: 0, scoreRight: 0.9, roofRatio: 0.3, meanLuma: 110, poleX: 0.01, poleContrast: 0.05 }).approved).toBe(false);
  });
});

describe('webcam 7 state', () => {
  it('starts with no image (page shows the waiting text)', () => {
    expect(EMPTY_STATE.current).toBeNull();
  });

  it('left → right → left only updates webcam 7 for the right frame', async () => {
    const outs: Record<string, Outcome> = { '100000': left('a'), '101000': right('b'), '102000': left('c') };
    const list = ['100000', '101000', '102000'].map((t) => item(t));
    const { state, effects } = await runBatch(list, EMPTY_STATE, NOW, async (it) => outs[it.key.slice(9, 15)]);
    expect(effects.map((e) => e.effect)).toEqual(['rejected', 'published', 'rejected']);
    expect(state.current?.hash).toBe('b');
  });

  it('handles several archive frames between checks; newest right wins', async () => {
    const list = ['100000', '101000', '102000', '103000'].map((t) => item(t));
    const { state } = await runBatch(list, EMPTY_STATE, NOW, async (it) =>
      it.key.includes('101000') ? right('r1') : it.key.includes('103000') ? right('r2') : left('x'));
    expect(state.current?.hash).toBe('r2');
    expect(state.previous?.hash).toBe('r1');
  });

  it('a duplicate (same hash) changes neither image nor time', async () => {
    const first = await runBatch([item('100000')], EMPTY_STATE, NOW, async () => right('same'));
    const before = first.state.current;
    const second = await runBatch([item('101000')], first.state, NOW, async () => ({
      ...right('same', 'other'), capturedAt: '2026-12-10T10:10:00Z',
    }));
    expect(second.effects[0].effect).toBe('duplicate');
    expect(second.state.current).toEqual(before);
  });

  it('already processed keys are not processed again', () => {
    const s = applyOutcome(EMPTY_STATE, item('100000'), left('a')).state;
    expect(planRun([item('100000')], s, NOW)).toEqual([]);
  });

  it('a transient error is retried later and is not lost when the cursor moves on', async () => {
    let calls = 0;
    const r1 = await runBatch([item('100000'), item('101000')], EMPTY_STATE, NOW, async (it) => {
      if (it.key.includes('100000')) { calls++; throw new Error('timeout'); }
      return left('l');
    });
    expect(r1.state.cursorKey).toContain('101000');
    expect(r1.state.retry.map((r) => r.key)).toEqual([item('100000').key]);
    const r2 = await runBatch([item('101000')], r1.state, NOW, async () => right('late'));
    expect(calls).toBe(1);
    expect(r2.state.current?.key).toBe(item('100000').key);
    expect(r2.state.retry).toEqual([]);
  });

  it('a late retry of an older frame never overwrites a newer published image', () => {
    let s = applyOutcome(EMPTY_STATE, item('100000'), { kind: 'transient_error', error: 't' }).state;
    s = applyOutcome(s, item('101000'), right('new')).state;
    const r = applyOutcome(s, item('100000'), right('old'));
    expect(r.effect).toBe('older_than_current');
    expect(r.state.current?.hash).toBe('new');
  });

  it('source errors and uncertain frames keep the last approved image and time', () => {
    const s = applyOutcome(EMPTY_STATE, item('100000'), right('ok')).state;
    for (const out of [
      { kind: 'permanent_error', error: 'source_format_unknown' },
      { kind: 'not_right', hash: 'u', reason: 'low_margin' },
      { kind: 'transient_error', error: 'image_http_503' },
    ] as Outcome[]) {
      expect(applyOutcome(s, item('101000'), out).state.current).toEqual(s.current);
    }
  });

  it('gives up after the attempt limit and drops retries outside the window', () => {
    let s = EMPTY_STATE;
    let effect = '';
    for (let i = 0; i < 3; i++) ({ state: s, effect } = applyOutcome(s, item('100000'), { kind: 'transient_error', error: 't' }));
    expect(effect).toBe('dropped');
    const q = applyOutcome(EMPTY_STATE, item('060000'), { kind: 'transient_error', error: 't' }).state;
    expect(planRun([], q, NOW)).toEqual([]);
  });

  it('limits the number of frames per run', () => {
    const list = Array.from({ length: 20 }, (_, i) => item(`1${String(i).padStart(2, '0')}000`));
    expect(planRun(list, EMPTY_STATE, NOW)).toHaveLength(6);
  });
});

import { isWebcam7PreviewHost, webcam7Visible, formatWebcam7Time, WEBCAM7_ENABLED_IN_PRODUCTION } from './gate';
describe('webcam 7 visibility and time label', () => {
  it('is on on the public site after owner activation, and in previews', () => {
    expect(WEBCAM7_ENABLED_IN_PRODUCTION).toBe(true);
    for (const h of ['bjorli.no', 'www.bjorli.no', 'bjorli-snow-escape.lovable.app', 'abc.pages.dev'])
      expect(webcam7Visible(h)).toBe(true);
    for (const h of ['id-preview--d741a75f-6c60-4d49-8c6e-bb89cb31ede0.lovable.app', 'localhost'])
      expect(isWebcam7PreviewHost(h)).toBe(true);
    expect(isWebcam7PreviewHost('id-preview--x.evil.com')).toBe(false);
  });
  const L = { captured: 'Bildet er fra kl.', fetched: 'Hentet kl.' };
  it('uses "Bildet er fra" only for verified capture time, in Oslo time', () => {
    const now = new Date('2026-12-10T15:00:00Z');
    expect(formatWebcam7Time('2026-12-10T10:10:07Z', 'captured', L, 'nb-NO', now)).toBe('Bildet er fra kl. 11:10');
    expect(formatWebcam7Time('2026-12-10T10:10:07Z', 'fetched', L, 'nb-NO', now)).toBe('Hentet kl. 11:10');
    expect(formatWebcam7Time('2026-12-09T10:10:07Z', 'captured', L, 'nb-NO', now)).toMatch(/^Bildet er fra kl\. 11:10 9\. des/);
  });
});
