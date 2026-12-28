import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LOCALES } from '../../i18n/locales/types';
import { COPY } from './planningCopy';
import { FAMILY_EXAMPLE, PASS_TOTAL, familySubtotal, fjordPath, FJORD_ARTICLES } from './planningFacts';
import { FamilyBudget, TrainGuide, LongSkiSeason, FjordRail, FjordLink } from '../../components/PlanningGuides';

describe('public planning content — shared across hydrated and HTML renderers', () => {
  it('uses the verified individual ticket example and optional new cards, without accommodation rates', () => {
    expect(PASS_TOTAL).toBe(4160);
    expect(FAMILY_EXAMPLE.keycard).toBe(80);
    expect(familySubtotal(4,0,0,0,0)).toBe(4480);
    expect(familySubtotal(9,-10,250,NaN,10)).toBe(4740);
    expect(familySubtotal(-2,0,0,0,0)).toBe(4160);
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
      expect(html).toContain('data-budget-total="4160"');
      expect(html).not.toMatch(/1290|2580|6740|7060|7660|Bjorliheimen hyttepriser/);
      expect(html).toContain(fjordPath(locale));
      expect(html).toContain('https://www.sj.no/wp-content/uploads/2026/10/rauma-line.pdf');
    }
  });
});
