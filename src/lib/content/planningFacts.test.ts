import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LOCALES } from '../../i18n/locales/types';
import { COPY } from './planningCopy';
import { FAMILY_EXAMPLE, PASS_TOTAL, SEASON_HISTORY, familySubtotal, fjordPath, FJORD_ARTICLES } from './planningFacts';
import { FamilyBudget, TrainGuide, SeasonHistory, FjordRail, FjordLink } from '../../components/PlanningGuides';

describe('public planning content — shared across hydrated and HTML renderers', () => {
  it('uses the verified individual ticket example and optional new cards, without accommodation rates', () => {
    expect(PASS_TOTAL).toBe(4160);
    expect(FAMILY_EXAMPLE.keycard).toBe(80);
    expect(familySubtotal(4,0,0,0,0)).toBe(4480);
    expect(familySubtotal(9,-10,250,NaN,10)).toBe(4740);
    expect(familySubtotal(-2,0,0,0,0)).toBe(4160);
  });
  it('uses the corrected historical data and keeps the ongoing season distinct', () => {
    expect(SEASON_HISTORY.map(r=>r.days)).toEqual([147,147,135,164,134,134,35]);
    expect(SEASON_HISTORY.find(r=>r.season==='2022/23')?.first).toBe('2022-12-02');
    expect(SEASON_HISTORY.at(-1)).toMatchObject({ first:'2026-11-21', last:'2026-12-27', basis:'ongoing' });
  });
  it('has six distinct locale URLs, full itinerary, localized source data and real links', () => {
    expect(new Set(LOCALES.map(fjordPath)).size).toBe(6);
    for(const locale of LOCALES){
      expect(FJORD_ARTICLES[locale].body).toContain('/reisen-hit/');
      expect(FJORD_ARTICLES[locale].body).toContain('Trollstigen');
      expect(COPY[locale].fields).toHaveLength(5);
      const html = [TrainGuide, SeasonHistory, FamilyBudget, FjordRail, FjordLink].map(C=>renderToStaticMarkup(createElement(C,{locale}))).join('');
      expect(html).toContain('data-planning-guide="train"');
      expect(html).toContain('12:44');
      expect(html).toContain('data-planning-guide="season-history"');
      expect(html).toContain('2020/21');
      expect(html).toContain('data-budget-total="4160"');
      expect(html).not.toMatch(/1290|2580|6740|7060|7660|Bjorliheimen hyttepriser/);
      expect(html).toContain(fjordPath(locale));
      expect(html).toContain('https://www.sj.no/wp-content/uploads/2026/10/rauma-line.pdf');
    }
  });
});
