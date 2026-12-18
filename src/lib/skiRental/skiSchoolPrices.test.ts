import { describe, expect, it } from 'vitest';
import { FAMILY_PACKAGE_PRICE, MINI_SKI_SCHOOL_PRICE, PRIVATE_LESSONS, SKI_SCHOOL_PRICE_COPY } from './skiSchoolPrices';

describe('ski school prices (owner price sheet)', () => {
  it('keeps the confirmed prices', () => {
    expect(PRIVATE_LESSONS.map((p) => [p.minutes, p.onePerson, p.extraPerson])).toEqual([
      [50, 595, 295], [90, 995, 495], [120, 1195, 595], [180, 1495, 695],
    ]);
    expect(MINI_SKI_SCHOOL_PRICE).toBe(395);
    expect(FAMILY_PACKAGE_PRICE).toBe(2500);
  });

  it('labels durations in every language', () => {
    expect(PRIVATE_LESSONS.map((p) => SKI_SCHOOL_PRICE_COPY.no.minutes(p.minutes))).toEqual(['50 min', '90 min', '2 timer', '3 timer']);
    expect(SKI_SCHOOL_PRICE_COPY.en.minutes(120)).toBe('2 hours');
    expect(SKI_SCHOOL_PRICE_COPY.de.minutes(50)).toBe('50 Min.');
    expect(SKI_SCHOOL_PRICE_COPY.nl.minutes(180)).toBe('3 uur');
    expect(SKI_SCHOOL_PRICE_COPY.sv.minutes(120)).toBe('2 timmar');
  });
});
