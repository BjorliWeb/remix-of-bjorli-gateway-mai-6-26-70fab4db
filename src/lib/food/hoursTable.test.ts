import { describe, expect, it } from 'vitest';
import raw from '@/generated/food-content.json';
import { parseFoodSnapshot } from './content';
import { foodHoursTable, shortDate, shortRange } from './hoursTable';
import type { FoodSnapshot, OpeningException } from './types';

const iv = (open: string, close: string, closesNextDay = false) => ({ id: `${open}${close}`, open, close, closesNextDay });
const ex = (start: string, end: string, open: string | null, close = '', next = false): OpeningException => ({
  id: `${start}-${end}`, startDate: start, endDate: end, closed: open === null, intervals: open === null ? [] : [iv(open, close, next)], note: '',
});

function snapshot(): FoodSnapshot {
  const s = structuredClone(parseFoodSnapshot(raw));
  for (const venue of s.venues) venue.opening = { weekly: [], exceptions: [] };
  const kafe = s.venues.find((v) => v.slug === 'fjellkafe')!;
  const lounge = s.venues.find((v) => v.slug === 'loftet')!;
  lounge.translations.no.name = 'Loungen';
  kafe.opening.exceptions = [ex('2026-12-18', '2026-12-23', '10:00', '17:00'), ex('2026-12-24', '2026-12-24', '10:00', '15:00'), ex('2027-01-04', '2027-01-05', null)];
  lounge.opening.exceptions = [ex('2026-12-18', '2026-12-20', '17:00', '00:00', true), ex('2026-12-21', '2026-12-23', '17:00', '23:00')];
  return s;
}

describe('opening hours table (Mat og drikke)', () => {
  it('formats short dates and ranges without weekday or year', () => {
    expect(shortDate('no', '2026-12-24')).toBe('24. des');
    expect(shortRange('no', '2026-12-18', '2026-12-20')).toBe('18.–20. des');
    expect(shortRange('no', '2026-12-31', '2027-01-02')).toBe('31. des–2. jan');
    expect(shortDate('en', '2026-12-24')).toBe('24 Dec');
    expect(shortRange('en', '2026-12-18', '2026-12-20')).toBe('18–20 Dec');
    expect(shortDate('de', '2027-01-04')).toBe('4. Jan');
  });

  it('puts both venues side by side and merges days with the same hours for both', () => {
    const table = foodHoursTable(snapshot(), 'no', '2026-12-18');
    expect(table.columns.map((c) => c.name)).toEqual(['Bjorli Fjellkafe', 'Loungen']);
    expect(table.rows.map((r) => [r.label, ...r.cells.map((c) => c.text)])).toEqual([
      ['18.–20. des', '10:00–17:00', '17:00–00:00'],
      ['21.–23. des', '10:00–17:00', '17:00–23:00'],
      ['24. des', '10:00–15:00', 'Ikke oppgitt'],
      ['4.–5. jan', 'Stengt', 'Ikke oppgitt'],
    ]);
    expect(table.rows[0].today).toBe(true);
    expect(table.rows.slice(1).some((r) => r.today)).toBe(false);
  });

  it('never shows missing hours as closed, and drops a venue with nothing registered', () => {
    const s = snapshot();
    s.venues.find((v) => v.slug === 'loftet')!.opening.exceptions = [];
    const table = foodHoursTable(s, 'no', '2026-12-18');
    expect(table.columns.map((c) => c.slug)).toEqual(['fjellkafe']);
    expect(table.rows.flatMap((r) => r.cells).some((c) => c.state === 'unknown' && c.text === 'Stengt')).toBe(false);
  });

  it('includes Heiskroa Varmestue for overlapping dates without inventing hours or extending the table', () => {
    const s = snapshot();
    const h = s.venues.find((v) => v.slug === 'heiskroa')!;
    h.opening.exceptions = [
      ex('2026-12-19', '2026-12-20', '10:00', '16:30'),
      ex('2026-12-21', '2026-12-21', null),
      ex('2027-01-08', '2027-01-12', '10:00', '16:30'),
    ];
    const table = foodHoursTable(s, 'no', '2026-12-18');
    expect(table.columns.map((c) => c.name)).toEqual(['Bjorli Fjellkafe', 'Loungen', 'Heiskroa Varmestue']);
    expect(table.rows.map((r) => [r.label, r.cells[2].text])).toEqual([
      ['18. des', 'Ikke oppgitt'], ['19.–20. des', '10:00–16:30'],
      ['21. des', 'Stengt'], ['22.–23. des', 'Ikke oppgitt'],
      ['24. des', 'Ikke oppgitt'], ['4.–5. jan', 'Ikke oppgitt'],
    ]);
    expect(foodHoursTable(s, 'en', '2026-12-18').columns[2].name).toBe('Heiskroa Varmestue');
    h.opening.exceptions = [ex('2027-01-08', '2027-01-12', '10:00', '16:30')];
    expect(foodHoursTable(s, 'no', '2026-12-18').columns.map((c) => c.slug)).toEqual(['fjellkafe', 'loftet']);
    h.opening.exceptions = [ex('2026-12-19', '2026-12-20', '10:00', '16:30')];
    h.visible = false;
    expect(foodHoursTable(s, 'no', '2026-12-18').columns.map((c) => c.slug)).toEqual(['fjellkafe', 'loftet']);
  });

  it('is empty when no venue has registered hours', () => {
    const s = snapshot();
    for (const v of s.venues) v.opening = { weekly: [], exceptions: [] };
    expect(foodHoursTable(s, 'no', '2026-12-18')).toEqual({ columns: [], rows: [] });
  });
});
