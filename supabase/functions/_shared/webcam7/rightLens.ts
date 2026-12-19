// Positive identification of the RIGHT lens of the Reolink Duo on webcam.io P4dKmP
// (webcam 7). Pure, dependency-free and Node/Deno-safe so the same code can run in
// vitest and, after approval, in the webcam6-refresh Edge Function.
//
// Right lens = open valley view with a thin vertical pole at the very left edge
// and NO dark chair-lift roof top-left. "Not left" is never enough: every check
// below must pass, otherwise the frame is rejected and nothing is published.

export interface RightFeatures {
  /** dot(descriptor, LEFT_TEMPLATE) from webcam6-refresh/lensFilter.ts */
  scoreLeft: number;
  /** dot(descriptor, RIGHT_TEMPLATE) from webcam6-refresh/lensFilter.ts */
  scoreRight: number;
  /** roof-box / sky-box luminance from lensFilter.ts (low = left-lens roof present) */
  roofRatio: number;
  meanLuma: number;
  /** x position (0..1) of the darkest column in the left-edge band */
  poleX: number;
  /** (median - min) / median of that band; >0 means a darker column exists */
  poleContrast: number;
}

export interface RightDecision {
  approved: boolean;
  reason:
    | 'right_lens'
    | 'too_dark'
    | 'overexposed'
    | 'roof_present'
    | 'roof_ratio_abnormal'
    | 'low_right_score'
    | 'low_margin'
    | 'pole_not_found';
}

export const RIGHT_THRESHOLDS = {
  minMeanLuma: 25, // same darkness floor as webcam 6; lens checks still apply
  maxMeanLuma: 255, // full decoded luminance range, as for webcam 6
  minRoofRatio: 0.8, // left-lens roof frames measure 0.13-0.5
  maxRoofRatio: Infinity, // bright snow is not a wrong-lens signal; require finite data
  minScoreRight: 0.2,
  minMargin: 0.15, // scoreRight - scoreLeft
  maxPoleX: 0.02, // pole sits in the first ~1 % of the width on right frames
  minPoleContrast: 0.01,
};

export function classifyRight(f: RightFeatures, th = RIGHT_THRESHOLDS): RightDecision {
  if (!(f.meanLuma >= th.minMeanLuma)) return { approved: false, reason: 'too_dark' };
  if (f.meanLuma > th.maxMeanLuma) return { approved: false, reason: 'overexposed' };
  if (!(f.roofRatio >= th.minRoofRatio)) return { approved: false, reason: 'roof_present' };
  if (!Number.isFinite(f.roofRatio) || f.roofRatio > th.maxRoofRatio) return { approved: false, reason: 'roof_ratio_abnormal' };
  if (!(f.scoreRight >= th.minScoreRight)) return { approved: false, reason: 'low_right_score' };
  if (!(f.scoreRight - f.scoreLeft >= th.minMargin)) return { approved: false, reason: 'low_margin' };
  if (!(f.poleX <= th.maxPoleX && f.poleContrast >= th.minPoleContrast)) {
    return { approved: false, reason: 'pole_not_found' };
  }
  return { approved: true, reason: 'right_lens' };
}

/** Darkest column in the left-edge band (x 0.5-8 %, y 10-55 %) of RGBA pixels. */
export function extractPole(data: Uint8Array | Uint8ClampedArray, w: number, h: number) {
  const x0 = Math.floor(0.005 * w);
  const x1 = Math.max(x0 + 1, Math.floor(0.08 * w));
  const y0 = Math.floor(0.1 * h);
  const y1 = Math.max(y0 + 1, Math.floor(0.55 * h));
  const cols: number[] = [];
  for (let x = x0; x < x1; x++) {
    let s = 0;
    for (let y = y0; y < y1; y++) {
      const i = (y * w + x) * 4;
      s += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    cols.push(s / (y1 - y0));
  }
  const sorted = [...cols].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  let minI = 0;
  for (let i = 1; i < cols.length; i++) if (cols[i] < cols[minI]) minI = i;
  return {
    poleX: (minI + x0) / w,
    poleContrast: median > 1 ? (median - cols[minI]) / median : 0,
  };
}
