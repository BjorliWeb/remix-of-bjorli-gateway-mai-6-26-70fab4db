import { describe, expect, it } from 'vitest';
import { foodImageHidden, foodImageSource } from './views';
import type { FoodVenueContent } from './types';

const venue = (images: FoodVenueContent['images']) => ({ images } as unknown as FoodVenueContent);
const alt = { no: '', en: '', de: '', nl: '', da: '', sv: '' };

describe('food image visibility', () => {
  it('hidden fixed-slot image is not rendered and does not fall back to the original', () => {
    const v = venue([{ id: 'pizza', source: 'builtin:pizza', alt, hidden: true }]);
    expect(foodImageHidden(v, 'pizza')).toBe(true);
  });
  it('restored original is visible and uses the built-in asset', () => {
    const v = venue([{ id: 'pizza', source: 'builtin:pizza', alt, hidden: false }]);
    expect(foodImageHidden(v, 'pizza')).toBe(false);
    expect(foodImageSource(v, 'pizza', '/orig.webp')).toBe('/orig.webp');
  });
  it('replaced image uses the replacement', () => {
    const v = venue([{ id: 'pizza', source: '/generated/food/x.webp', alt }]);
    expect(foodImageSource(v, 'pizza', '/orig.webp')).toBe('/generated/food/x.webp');
  });
});
