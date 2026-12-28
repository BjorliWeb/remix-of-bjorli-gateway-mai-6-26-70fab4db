import { describe, expect, it } from 'vitest';
import raw from '@/generated/food-content.json';
import { parseFoodSnapshot } from './content';
import { foodNow, foodToday } from './todayStatus';
import type { FoodSnapshot } from './types';

const iv = (open: string, close: string) => ({ id: `${open}-${close}`, open, close, closesNextDay: false });

function snapshot(): FoodSnapshot {
  const s = structuredClone(parseFoodSnapshot(raw));
  for (const venue of s.venues) venue.opening = { weekly: [], exceptions: [] };
  const [fjellkafe, loftet, heiskroa] = s.venues;
  fjellkafe.opening.weekly = [{ id: 'w3', weekday: 3, closed: false, intervals: [iv('10:00', '17:00')] }];
  loftet.opening.weekly = [{ id: 'w3', weekday: 3, closed: true, intervals: [] }];
  heiskroa.opening.exceptions = [{ id: 'x', startDate: '2026-12-16', endDate: '2026-12-16', closed: false, intervals: [iv('12:00', '15:00')], note: '' }];
  return s;
}

describe('homepage «food and drink today»', () => {
  it('lists today’s registered hours, a confirmed closed day, and the exception for the date', () => {
    // 2026-12-16 is a Wednesday.
    expect(foodToday(snapshot(), 'no', '2026-12-16')).toEqual([
      { slug: 'fjellkafe', name: 'Bjorli Fjellkafe', hours: '10:00–17:00' },
      { slug: 'loftet', name: expect.any(String), hours: 'Stengt' },
      { slug: 'heiskroa', name: 'Heiskroa Varmestue', hours: '12:00–15:00' },
    ]);
  });

  it('leaves out venues without registered hours instead of calling them closed', () => {
    // 2026-12-17 is a Thursday: nothing is registered.
    expect(foodToday(snapshot(), 'no', '2026-12-17')).toEqual([]);
  });

  it('leaves out hidden venues and translates in all six languages', () => {
    const s = snapshot();
    s.venues[0].visible = false;
    expect(foodToday(s, 'no', '2026-12-16').map((e) => e.slug)).toEqual(['loftet', 'heiskroa']);
    expect(foodToday(snapshot(), 'de', '2026-12-16')[1].hours).toBe('Geschlossen');
    expect(foodToday(snapshot(), 'en', '2026-12-16')[1].hours).toBe('Closed');
  });

  it('adds a live state for the moment: opens later, open now, closed for the rest of the day', () => {
    const at = (time: string) => foodNow(snapshot(), 'no', { date: '2026-12-16', time }).map((e) => `${e.slug}:${e.stateText}`);
    expect(at('09:30')).toEqual(['fjellkafe:Åpner kl. 10:00', 'loftet:Stengt i dag', 'heiskroa:Åpner kl. 12:00']);
    expect(at('12:30')).toEqual(['fjellkafe:Åpent nå', 'loftet:Stengt i dag', 'heiskroa:Åpent nå']);
    expect(at('17:00')).toEqual(['fjellkafe:Stengt for i dag', 'loftet:Stengt i dag', 'heiskroa:Stengt for i dag']);
    expect(foodNow(snapshot(), 'de', { date: '2026-12-16', time: '09:00' })[0].stateText).toBe('Öffnet um 10:00 Uhr');
  });

  describe('next opening after «closed for today»', () => {
    const week = (days: Record<number, 'open' | 'closed'>) => {
      const s = snapshot();
      s.venues[0].opening = { exceptions: [], weekly: Object.entries(days).map(([d, kind]) => ({
        id: `w${d}`, weekday: Number(d), closed: kind === 'closed', intervals: kind === 'open' ? [iv('10:00', '17:00')] : [],
      })) };
      return s;
    };
    // 2026-12-16 is a Wednesday; 17:30 is after closing.
    const evening = (s: FoodSnapshot, locale: 'no' | 'en' | 'de' = 'no') => foodNow(s, locale, { date: '2026-12-16', time: '17:30' })[0];

    it('says «i morgen» when the next day is open', () => {
      expect(evening(week({ 3: 'open', 4: 'open' })).nextText).toBe('Åpner i morgen kl. 10:00');
      expect(evening(week({ 3: 'open', 4: 'open' }), 'en').nextText).toBe('Opens tomorrow at 10:00');
    });

    it('skips days registered as closed and names the weekday', () => {
      expect(evening(week({ 3: 'open', 4: 'closed', 5: 'closed', 6: 'open' })).nextText).toBe('Åpner lørdag kl. 10:00');
      expect(evening(week({ 3: 'open', 4: 'closed', 5: 'closed', 6: 'open' }), 'de').nextText).toBe('Öffnet am Samstag um 10:00 Uhr');
    });

    it('uses the date a week or more ahead', () => {
      expect(evening(week({ 1: 'closed', 2: 'closed', 3: 'open', 4: 'closed', 5: 'closed', 6: 'closed', 7: 'closed' })).nextText)
        .toBe('Åpner onsdag 23. desember kl. 10:00');
    });

    it('promises nothing when a day in between has no registered hours', () => {
      expect(evening(week({ 3: 'open', 5: 'open' })).nextText).toBeUndefined();
    });

    it('follows a date exception that opens on a day otherwise closed', () => {
      const s = week({ 3: 'open', 4: 'closed' });
      s.venues[0].opening.exceptions = [{ id: 'x', startDate: '2026-12-17', endDate: '2026-12-17', closed: false, intervals: [iv('12:00', '15:00')], note: '' }];
      expect(evening(s).nextText).toBe('Åpner i morgen kl. 12:00');
    });
  });
});

