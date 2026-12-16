import { describe, expect, it } from 'vitest';
import { copyExceptionToDates, datesInRange, partitionExceptions, venueStatusAt } from './editorTools';
import type { OpeningException, OpeningSchedule } from './types';

const iv = (open: string, close: string, closesNextDay = false) => ({ id: `${open}${close}`, open, close, closesNextDay });
const ex = (id: string, start: string, end: string, closed = false, intervals = [iv('12:00', '18:00')]): OpeningException => ({ id, startDate: start, endDate: end, closed, intervals: closed ? [] : intervals, note: '' });

describe('venue card status', () => {
  const schedule: OpeningSchedule = { weekly: [], exceptions: [ex('a', '2026-12-27', '2026-12-27', false, [iv('18:00', '02:00', true)]), ex('b', '2026-12-28', '2026-12-28', true)] };
  it('never treats missing hours as closed', () => {
    expect(venueStatusAt(schedule, { date: '2026-12-14', time: '12:00' })).toEqual({ kind: 'unspecified', text: 'Åpningstid ikke registrert' });
  });
  it('shows a later opening time, open now, and stays open past midnight into a closed day', () => {
    expect(venueStatusAt(schedule, { date: '2026-12-27', time: '15:00' }).text).toBe('Åpner kl. 18.00');
    expect(venueStatusAt(schedule, { date: '2026-12-27', time: '23:30' }).kind).toBe('open');
    expect(venueStatusAt(schedule, { date: '2026-12-28', time: '01:30' }).text).toBe('Åpent nå · stenger kl. 02.00');
    expect(venueStatusAt(schedule, { date: '2026-12-28', time: '02:00' }).text).toBe('Stengt i dag');
  });
});

describe('exception tools', () => {
  it('sorts upcoming exceptions chronologically and moves ended ones to history', () => {
    const { upcoming, expired } = partitionExceptions([ex('c', '2026-12-31', '2026-12-31'), ex('old', '2026-11-01', '2026-11-02'), ex('d', '2026-12-24', '2026-12-24')], '2026-12-14');
    expect(upcoming.map((i) => i.id)).toEqual(['d', 'c']);
    expect(expired.map((i) => i.id)).toEqual(['old']);
  });
  it('keeps an exception with a half-typed year (0002, 0202) in the visible list instead of hiding it as ended', () => {
    const { upcoming, expired } = partitionExceptions([ex('typing', '0002-12-24', '0002-12-24'), ex('typing2', '0202-12-24', '0202-12-24'), ex('new', '', '')], '2026-12-16');
    expect(upcoming.map((i) => i.id).sort()).toEqual(['new', 'typing', 'typing2']);
    expect(expired).toEqual([]);
  });
  it('copies hours to several dates as single-day exceptions with fresh ids', () => {
    let n = 0;
    const copies = copyExceptionToDates(ex('s', '2026-12-24', '2026-12-24'), ['2026-12-26', '2026-12-25', 'bad', '2026-12-25'], () => `id${n++}`);
    expect(copies.map((c) => c.startDate)).toEqual(['2026-12-25', '2026-12-26']);
    expect(new Set(copies.flatMap((c) => [c.id, ...c.intervals.map((i) => i.id)])).size).toBe(4);
  });
  it('expands a period across the new year', () => {
    expect(datesInRange('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(datesInRange('2027-01-02', '2026-12-30')).toEqual([]);
  });
});
