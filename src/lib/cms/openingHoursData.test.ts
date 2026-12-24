import { describe, expect, it } from 'vitest';
import { LOCALES } from '@/i18n/locales/types';
import { getOpeningHoursData } from './openingHoursData';

describe('/apningstider page data', () => {
  it.each(LOCALES)('%s: early-season card disappears after its last date; other sections remain', (l) => {
    const lastDay = getOpeningHoursData(l, '2026-12-13').sections;
    const nextDay = getOpeningHoursData(l, '2026-12-14').sections;
    expect(lastDay.some((s) => s.id === 'early')).toBe(true);
    expect(nextDay.map((s) => s.id)).toEqual(lastDay.filter((s) => s.id !== 'early').map((s) => s.id));
    expect(nextDay.some((s) => s.id === 'christmas')).toBe(true);
    expect(nextDay.some((s) => s.id === 'mini')).toBe(true);
    expect(getOpeningHoursData(l, '2026-12-24').sections.some((s) => s.id === 'early')).toBe(false);
  });

  it.each(LOCALES)('%s: Heiskroa line is replaced by Bjorli Fjellkafe; shop line kept', (l) => {
    const d = getOpeningHoursData(l, '2026-11-27');
    expect(d.hours.join(' ')).not.toMatch(/Heiskroa/);
    expect(d.hours.join(' ')).toMatch(/Intersport/);
    expect(d.fjellkafe.title).toBe('Bjorli Fjellkafe');
  });

  it('in November: shows the dated Fjellkafe exceptions that have not ended yet', () => {
    const d = getOpeningHoursData('no', '2026-11-27');
    expect(d.fjellkafe.rows.length).toBeGreaterThan(0);
    expect(d.fjellkafe.rows.every((row) => !/november 2026/.test(row.label ?? '') || !/\b([1-9]|1\d|2[0-6])\. november/.test(row.label ?? ''))).toBe(true);
  });

  it('from December: November exceptions disappear, the lift-hours text remains', () => {
    const d = getOpeningHoursData('no', '2026-12-01');
    expect(d.fjellkafe.rows).toEqual([]);
    expect(d.fjellkafe.text).toMatch(/hele heisens åpningstid/);
  });
});
