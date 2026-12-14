import { describe, expect, it } from 'vitest';
import raw from '@/generated/food-content.json';
import { markFoodTranslationsForReview, parseFoodSnapshot, publicFoodSource, venueFromSnapshot } from './content';
import { fjellkafeView, foodOpeningDisplay } from './views';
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

  it('keeps review status when a later image or PDF save leaves Norwegian source text unchanged', () => {
    const snapshot = parseFoodSnapshot(raw);
    const previous = structuredClone(venueFromSnapshot(snapshot, 'fjellkafe'));
    const changed = structuredClone(previous);
    changed.menu[0].translations.no.description = 'Syntetisk endret norsk menytekst';
    const reviewed = markFoodTranslationsForReview(previous, changed);
    expect(reviewed.translations.en.status).toBe('needs_review');
    const mediaOnly = structuredClone(reviewed);
    mediaOnly.menuPdf = 'draft:002360b4-e93d-49a1-affc-153b123b636d';
    const savedAgain = markFoodTranslationsForReview(reviewed, mediaOnly);
    expect(savedAgain.translations.en.status).toBe('needs_review');
    expect(savedAgain.menu[0].priceNok).toBe(previous.menu[0].priceNok);
    expect(savedAgain.menu[0].allergens).toEqual(previous.menu[0].allergens);
  });

  it('keeps every dated exception in static output so future dates need no rebuild', () => {
    const snapshot = parseFoodSnapshot(raw);
    const venue = structuredClone(venueFromSnapshot(snapshot, 'fjellkafe'));
    venue.opening.exceptions = [
      { id: 'past', startDate: '2026-12-24', endDate: '2026-12-24', closed: true, intervals: [], note: '' },
      { id: 'future', startDate: '2027-12-27', endDate: '2027-12-27', closed: false, intervals: [{ id: 'new-year', open: '18:00', close: '02:00', closesNextDay: true }], note: '' },
    ];
    const display = foodOpeningDisplay(venue, 'no', '2026-12-14');
    expect(display.rows.map((row) => row.text)).toEqual(['Stengt', '18:00–02:00 (neste dag)']);
    expect(display.rows.map((row) => row.label).join(' ')).toContain('2027');
  });
});
