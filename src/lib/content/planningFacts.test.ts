import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LOCALES } from '../../i18n/locales/types';
import { COPY } from './planningCopy';
import { FAMILY_EXAMPLE, FAMILY_PASS_PRICES, WEEKEND_INDIVIDUAL_PRICES, familySubtotal, fjordPath, FJORD_ARTICLES } from './planningFacts';
import { FamilyBudget, TrainGuide, LongSkiSeason, FjordRail, FjordLink } from '../../components/PlanningGuides';

describe('public planning content — shared across hydrated and HTML renderers', () => {
  it('uses the official family and individual weekend tariffs, with optional new cards', () => {
    expect(FAMILY_PASS_PRICES).toEqual({twoDayEarly:2900,twoDayLate:3050,weekendEarly:2990,weekendLate:3140});
    expect(WEEKEND_INDIVIDUAL_PRICES).toEqual({adult:[1290,1350],juniorSenior:[1090,1140]});
    expect(FAMILY_EXAMPLE).toMatchObject({keycard:80,maxCards:6,juniorsMax:4,earlyEnd:'2027-02-11',lateStart:'2027-02-12'});
    for(const option of Object.keys(FAMILY_PASS_PRICES) as (keyof typeof FAMILY_PASS_PRICES)[]) {
      expect(familySubtotal(option,0,0,0,0,0)).toBe(FAMILY_PASS_PRICES[option]);
    }
    expect(familySubtotal('twoDayEarly',4,0,0,0,0)).toBe(3220);
    expect(familySubtotal('weekendLate',6,0,0,0,0)).toBe(3620);
    expect(familySubtotal('twoDayEarly',9,-10,250,NaN,10)).toBe(3640);
    expect(familySubtotal('twoDayEarly',-2,0,0,0,0)).toBe(2900);
  });
  it('renders only the compact long-season message and opening hours link in all locales', () => {
    for(const locale of LOCALES) {
      const html = renderToStaticMarkup(createElement(LongSkiSeason,{locale}));
      expect(html).toContain('data-planning-guide="long-ski-season"');
      expect(html).toContain(COPY[locale].seasonTitle);
      expect(html).toContain('150');
      expect(html).not.toMatch(/<table|SKIDATA|2020\/21|2022\/23|164|147|season-history/);
      expect(html).toContain('<a href=');
    }
  });
  it('has six distinct locale URLs, full itinerary, localized source data and real links', () => {
    expect(new Set(LOCALES.map(fjordPath)).size).toBe(6);
    for(const locale of LOCALES){
      expect(FJORD_ARTICLES[locale].body).toContain('/reisen-hit/');
      expect(FJORD_ARTICLES[locale].body).toContain('Trollstigen');
      expect(COPY[locale].fields).toHaveLength(5);
      const html = [TrainGuide, LongSkiSeason, FamilyBudget, FjordRail, FjordLink].map(C=>renderToStaticMarkup(createElement(C,{locale}))).join('');
      expect(html).toContain('data-planning-guide="train"');
      expect(html).toContain('12:44');
      expect(html).toContain('data-planning-guide="long-ski-season"');
      expect(html).not.toContain('2020/21');
      expect(html).toContain('data-budget-total="2900"');
      expect(html).not.toMatch(/data-budget-total="4160"|2580|6740|7060|7660|Bjorliheimen hyttepriser/);
      for(const price of [2900,3050,2990,3140]) expect(html).toContain(`data-family-pass-price="${price}"`);
      expect(html).toContain('https://bjorli.skiperformance.com/no/shopp#/no/support/prices');
      expect(html).toContain(fjordPath(locale));
      expect(html).toContain('https://www.sj.no/wp-content/uploads/2026/10/rauma-line.pdf');
    }
  });
});
