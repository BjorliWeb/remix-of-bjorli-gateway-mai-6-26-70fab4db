import rawSnapshot from '@/generated/food-content.json';
import { parseFoodSnapshot } from './content';
import type { FoodSnapshot } from './types';

// Statically bundled into React and read by prerender. Import or validation
// failure aborts the build; there is deliberately no hardcoded content fallback.
const published = parseFoodSnapshot(rawSnapshot);
const requiredRevision = import.meta.env?.VITE_FOOD_BUILD_REVISION
  ?? (typeof process !== 'undefined' ? process.env.VITE_FOOD_BUILD_REVISION : undefined);
if (requiredRevision && published.revisionId !== requiredRevision) {
  throw new Error(`Bygget bruker feil matrevisjon: ${published.revisionId}, forventet ${requiredRevision}`);
}
export const getPublishedFoodSnapshot = (): FoodSnapshot => published;
