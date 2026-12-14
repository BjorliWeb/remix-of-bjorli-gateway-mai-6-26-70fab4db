import { describe, expect, it } from 'vitest';
import raw from '@/generated/food-content.json';
import { parseFoodSnapshot, publicFoodSource, venueFromSnapshot } from './content';
import { fjellkafeView } from './views';
import type { FoodSnapshot } from './types';

describe('published food snapshot', () => {
  it('contains all four current ski venues and preserves reference prices and warming-room content', () => {
    const snapshot = parseFoodSnapshot(raw);
    expect(snapshot.venues.map((v) => v.slug)).toEqual(['fjellkafe', 'loftet', 'heiskroa', 'fjellbua']);
    expect(venueFromSnapshot(snapshot, 'fjellkafe').menu.map((item) => item.priceNok)).toEqual([239, 259, 279, 279, 279, 259]);
    expect(venueFromSnapshot(snapshot, 'heiskroa').translations.no.description).toContain('varmestue');
    expect(venueFromSnapshot(snapshot, 'fjellkafe').menuPdf).toBe('/meny/bjorli-fjellkafe-pizza-menu.pdf');
  });

  it('uses one numeric price in every language and never derives allergens', () => {
    const snapshot = parseFoodSnapshot(raw);
    for (const locale of ['no', 'en', 'de', 'nl', 'da', 'sv'] as const) {
      expect(fjellkafeView(snapshot, locale).pizzas[0].price).toBe(239);
    }
    expect(venueFromSnapshot(snapshot, 'fjellkafe').menu.every((item) => item.allergens.length === 0)).toBe(true);
  });

  it('fails closed instead of falling back to hardcoded content', () => {
    expect(() => parseFoodSnapshot(null)).toThrow('Ugyldig publisert matrevisjon');
    const invalid = structuredClone(raw) as unknown as FoodSnapshot;
    invalid.venues[0].menu[0].priceNok = -1;
    expect(() => parseFoodSnapshot(invalid)).toThrow();
  });

  it('maps only published versioned media into generated static files', () => {
    expect(publicFoodSource('food-public:revisions/abc/media')).toBe('/generated/food/revisions/abc/media');
    expect(publicFoodSource('/meny/existing.pdf')).toBe('/meny/existing.pdf');
  });
});
