import { describe, expect, it } from 'vitest';
import raw from '@/generated/food-content.json';
import { markFoodTranslationsForReview, parseFoodSnapshot, publicFoodSource, sameContent, venueFromSnapshot } from './content';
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

  it('keeps the last approved translation and allergens while numeric prices and hours change in every language', () => {
    const snapshot = parseFoodSnapshot(raw);
    const previous = structuredClone(venueFromSnapshot(snapshot, 'fjellkafe'));
    const changed = structuredClone(previous);
    const approvedEnglish = previous.translations.en.description;
    const allergens = structuredClone(previous.menu[0].allergens);
    changed.translations.no.description = 'Syntetisk endret norsk kilde for isolert test';
    changed.menu[0].priceNok = 189;
    changed.opening.exceptions = [{ id: 'future', startDate: '2027-12-27', endDate: '2027-12-27', closed: false,
      intervals: [{ id: 'late', open: '18:00', close: '02:00', closesNextDay: true }], note: '' }];
    const saved = markFoodTranslationsForReview(previous, changed);
    expect(saved.translations.en.description).toBe(approvedEnglish);
    expect(saved.translations.en.status).toBe('needs_review');
    expect(saved.menu[0].allergens).toEqual(allergens);
    const published = { ...snapshot, venues: snapshot.venues.map((venue) => venue.slug === saved.slug ? saved : venue) };
    for (const locale of ['no', 'en', 'de', 'nl', 'da', 'sv'] as const) {
      expect(fjellkafeView(published, locale).pizzas[0].price).toBe(189);
      expect(foodOpeningDisplay(saved, locale, '2026-12-14').rows[0].text).toContain('18:00');
      expect(foodOpeningDisplay(saved, locale, '2026-12-14').rows[0].text).toContain('02:00');
    }
  });

  it('shows fixed weekly hours (e.g. Wednesday 10–17) on the public pages in all six languages', () => {
    const snapshot = parseFoodSnapshot(raw);
    const venue = structuredClone(venueFromSnapshot(snapshot, 'fjellkafe'));
    venue.opening.exceptions = [
      { id: 'future', startDate: '2027-12-27', endDate: '2027-12-27', closed: true, intervals: [], note: '' },
    ];
    venue.opening.weekly = [
      { id: 'sun', weekday: 7, closed: true, intervals: [] },
      { id: 'wed', weekday: 3, closed: false, intervals: [{ id: 'w1', open: '10:00', close: '17:00', closesNextDay: false }] },
    ];
    const no = foodOpeningDisplay(venue, 'no', '2026-12-15');
    expect(no.rows.map((row) => `${row.label}: ${row.text}`).slice(0, 2)).toEqual(['Onsdag: 10:00–17:00', 'Søndag: Stengt']);
    // Days that are not registered are not listed (never shown as closed); the dated exception follows.
    expect(no.rows).toHaveLength(3);
    expect(no.rows[2].label).toContain('2027');
    const labels = { en: 'Wednesday', de: 'Mittwoch', nl: 'Woensdag', da: 'Onsdag', sv: 'Onsdag' } as const;
    for (const [locale, label] of Object.entries(labels) as [keyof typeof labels, string][]) {
      const row = foodOpeningDisplay(venue, locale, '2026-12-15').rows[0];
      expect(row.label).toBe(label);
      expect(row.text).toBe('10:00–17:00');
    }
  });

  it('hides ended dated exceptions while retaining current and future exceptions in first HTML', () => {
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

  it('treats content as unchanged when only the field order differs (database draft vs published)', () => {
    const snapshot = parseFoodSnapshot(raw);
    const published = venueFromSnapshot(snapshot, 'fjellkafe');
    // jsonb returns object keys ordered by length, then bytes.
    const jsonbOrder = (value: unknown): unknown => Array.isArray(value) ? value.map(jsonbOrder)
      : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1)).map(([k, v]) => [k, jsonbOrder(v)])) : value;
    const draft = jsonbOrder(structuredClone(published)) as typeof published;
    expect(JSON.stringify(draft)).not.toBe(JSON.stringify(published));
    expect(sameContent(draft, published)).toBe(true);
    // Saving the draft with only new opening hours must not flag the five translations.
    const edited = structuredClone(published);
    edited.opening.weekly = [{ id: 'w3', weekday: 3, closed: false, intervals: [{ id: 'i', open: '10:00', close: '17:00', closesNextDay: false }] }];
    const saved = markFoodTranslationsForReview(draft, edited);
    expect(Object.values(saved.translations).map((t) => t.status)).toEqual(Object.values(published.translations).map((t) => t.status));
    // A real change to the Norwegian text still flags them.
    edited.translations.no.description = `${edited.translations.no.description} Endret.`;
    expect(markFoodTranslationsForReview(draft, edited).translations.en.status).toBe('needs_review');
    expect(sameContent({ a: 1 }, { a: 2 })).toBe(false);
  });
});

