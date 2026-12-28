// Tells the lenses of webcam.io P4dKmP apart: right (webcam 7) and left (webcam 6).
// It is the only filter for webcam 7. For webcam 6 it comes in addition to leftLens.ts.
//
// Both lenses share one stream without any lens id. The filter compares the
// direction of edges, not brightness, in two separate parts of the picture:
//   near: chair-lift roof and pillar (left lens) or open sky and slope (right).
//         A few metres from the camera, so visible in fog too.
//   far:  lift mast (left lens) or the slope against the sky (right lens).
// Both parts must point to the same lens. The corners where a snow gun has
// stood since 18 Dec 2026 are left out, so moving it does not matter.
// How it was calibrated and measured: docs/webcam7/KALIBRERING-2026-12-28.md

import { lumaGrid } from './leftLens.ts';
import { FAR_TEMPLATE, NEAR_TEMPLATE } from './rightLensTemplates.ts';

export const GRID_W = 32;
export const GRID_H = 18;

export const RIGHT_THRESHOLDS = {
  minMeanLuma: 25, // same darkness floor as webcam 6
  // Night mode is pure grey (0.0). The greyest fog picture measured 2.6.
  minChroma: 1,
  // Similarity in each part of the picture: -1 = left lens, 1 = right lens.
  // The hardest of 569 left-lens frames scored -0.01.
  minMargin: 0.15,
};

/** The hardest of 476 other frames scored 0.03 at night and -0.15 in daylight. */
export const LEFT_MIN_MARGIN = 0.1;

/** [row from, row to, column from, column to], end not included. */
type Box = readonly [number, number, number, number];
export const NEAR: readonly Box[] = [[1, 10, 1, 15]];
export const FAR: readonly Box[] = [[5, 13, 15, 24], [5, 9, 24, 31]];

/** Edge direction per cell, without sign so that night images with inverted contrast match too. */
export function edges(grid: number[], boxes: readonly Box[]): number[] {
  const meanLuma = grid.reduce((a, b) => a + b, 0) / grid.length;
  const at = (x: number, y: number) => grid[y * GRID_W + x];
  const out: number[] = [];
  for (const [y0, y1, x0, x1] of boxes) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const gx = at(x + 1, y) - at(x - 1, y);
        const gy = at(x, y + 1) - at(x, y - 1);
        const weight = gx * gx + gy * gy + 0.15 * meanLuma + 1e-6;
        out.push((gx * gx - gy * gy) / weight, (2 * gx * gy) / weight);
      }
    }
  }
  return out;
}

export function similarity(a: number[], b: readonly number[]): number {
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return aa && bb ? dot / Math.sqrt(aa * bb) : 0;
}

export interface RightFeatures {
  near: number;
  far: number;
  meanLuma: number;
  chroma: number;
}

export type RightReason = 'right_lens' | 'too_dark' | 'night_mode' | 'left_lens' | 'uncertain';

export function rightFeatures(grid: number[], chroma: number): RightFeatures {
  return {
    near: similarity(edges(grid, NEAR), NEAR_TEMPLATE),
    far: similarity(edges(grid, FAR), FAR_TEMPLATE),
    meanLuma: grid.reduce((a, b) => a + b, 0) / grid.length,
    chroma,
  };
}

export function classifyRight(f: RightFeatures, th = RIGHT_THRESHOLDS): { approved: boolean; reason: RightReason } {
  const no = (reason: RightReason) => ({ approved: false, reason });
  if (!(f.meanLuma >= th.minMeanLuma)) return no('too_dark');
  if (!(f.near >= th.minMargin && f.far >= th.minMargin)) return no(f.near < 0 && f.far < 0 ? 'left_lens' : 'uncertain');
  if (!(f.chroma >= th.minChroma)) return no('night_mode');
  return { approved: true, reason: 'right_lens' };
}

/** True for a daylight frame that is clearly from the left lens. */
export const classifyLeft = (f: RightFeatures): boolean =>
  f.meanLuma >= RIGHT_THRESHOLDS.minMeanLuma &&
  f.chroma >= RIGHT_THRESHOLDS.minChroma &&
  f.near <= -LEFT_MIN_MARGIN &&
  f.far <= -LEFT_MIN_MARGIN;

/** Mean colour difference between channels; 0 for the camera's black-and-white night mode. */
export function chroma(rgba: Uint8Array | Uint8ClampedArray): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < rgba.length; i += 4 * 37) {
    sum += Math.abs(rgba[i] - rgba[i + 1]) + Math.abs(rgba[i + 1] - rgba[i + 2]);
    n++;
  }
  return n ? sum / n : 0;
}

export const rightFeaturesFromImage = (rgba: Uint8Array | Uint8ClampedArray, w: number, h: number) =>
  rightFeatures(lumaGrid(rgba, w, h, GRID_W, GRID_H), chroma(rgba));
