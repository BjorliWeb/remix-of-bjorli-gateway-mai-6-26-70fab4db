import { describe, expect, it } from 'vitest';
import { localizeHref } from './localizeHref';
import { LOCALES } from './locales/types';

describe('localizeHref — Norwegian-only pages', () => {
  it('points /handel at the Norwegian page from every locale', () => {
    for (const locale of LOCALES) {
      expect(localizeHref('/handel', locale)).toBe('/handel/');
    }
  });

  it('still localizes ordinary routes', () => {
    expect(localizeHref('/mat-og-drikke', 'en')).toBe('/en/food-and-drink/');
    expect(localizeHref('/overnatting', 'de')).toBe('/de/unterkunft/');
  });
});
