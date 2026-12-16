import { describe, expect, it } from 'vitest';
import {
  addDays, formatFoodPrice, formatOpeningDay, isOpenAt, osloLocalDateTime, resolveOpeningDay,
  validateOpeningHours, type LocalDateTime,
} from './openingHours';
import type { OpeningSchedule, TimeInterval } from './types';

const interval = (open: string, close: string, closesNextDay = false): TimeInterval => ({ id: `${open}-${close}`, open, close, closesNextDay });
const empty = (): OpeningSchedule => ({ weekly: [], exceptions: [] });
const at = (date: string, time: string): LocalDateTime => ({ date, time });

describe('food opening hours', () => {
  it('gives a single-date exception priority over a containing period and returns to the period afterwards', () => {
    const schedule = empty();
    schedule.exceptions = [
      { id: 'period', startDate: '2026-12-24', endDate: '2026-12-31', closed: false, intervals: [interval('12:00', '20:00')], note: '' },
      { id: 'single', startDate: '2026-12-27', endDate: '2026-12-27', closed: false, intervals: [interval('18:00', '02:00', true)], note: '' },
    ];
    expect(resolveOpeningDay(schedule, '2026-12-27').source).toBe('single-exception');
    expect(resolveOpeningDay(schedule, '2026-12-28').source).toBe('period-exception');
  });

  it('keeps 27 December open at 23:30 and 28 December at 01:30, then closes at exactly 02:00', () => {
    const schedule = empty();
    schedule.exceptions = [{ id: 'romjul', startDate: '2026-12-27', endDate: '2026-12-27', closed: false, intervals: [interval('18:00', '02:00', true)], note: '' }];
    expect(isOpenAt(schedule, at('2026-12-27', '23:30'))).toBe(true);
    expect(isOpenAt(schedule, at('2026-12-28', '01:30'))).toBe(true);
    expect(isOpenAt(schedule, at('2026-12-28', '02:00'))).toBe(false);
  });

  it('preserves the previous evening after midnight when the next date is closed', () => {
    const schedule = empty();
    schedule.exceptions = [
      { id: 'open', startDate: '2026-12-31', endDate: '2026-12-31', closed: false, intervals: [interval('18:00', '01:00', true)], note: '' },
      { id: 'closed', startDate: '2027-01-01', endDate: '2027-01-01', closed: true, intervals: [], note: '' },
    ];
    expect(isOpenAt(schedule, at('2027-01-01', '00:30'))).toBe(true);
    expect(isOpenAt(schedule, at('2027-01-01', '01:00'))).toBe(false);
    expect(resolveOpeningDay(schedule, '2027-01-01').closed).toBe(true);
  });

  it('handles consecutive exceptions, New Year and automatic return to the ordinary week', () => {
    const schedule = empty();
    schedule.weekly = [{ id: 'friday', weekday: 5, closed: false, intervals: [interval('10:00', '16:00')] }];
    schedule.exceptions = [
      { id: '30', startDate: '2026-12-30', endDate: '2026-12-30', closed: true, intervals: [], note: '' },
      { id: '31', startDate: '2026-12-31', endDate: '2026-12-31', closed: false, intervals: [interval('18:00', '01:00', true)], note: '' },
    ];
    expect(resolveOpeningDay(schedule, '2026-12-30').closed).toBe(true);
    expect(isOpenAt(schedule, at('2027-01-01', '00:30'))).toBe(true);
    expect(resolveOpeningDay(schedule, '2027-01-01').source).toBe('weekly');
    expect(isOpenAt(schedule, at('2027-01-01', '12:00'))).toBe(true);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('uses Oslo local dates across both DST transitions without a rebuild', () => {
    expect(osloLocalDateTime(new Date('2026-03-29T00:30:00Z')).date).toBe('2026-03-29');
    expect(osloLocalDateTime(new Date('2026-03-29T00:30:00Z')).time).toBe('01:30');
    expect(osloLocalDateTime(new Date('2026-10-25T00:30:00Z')).time).toBe('02:30');
    expect(osloLocalDateTime(new Date('2026-12-31T23:30:00Z')).date).toBe('2027-01-01');
  });

  it('supports multiple non-overlapping intervals on one weekday', () => {
    const schedule = empty();
    schedule.weekly = [{ id: 'monday', weekday: 1, closed: false, intervals: [interval('08:00', '11:00'), interval('12:00', '15:00')] }];
    expect(validateOpeningHours(schedule)).toEqual([]);
    expect(isOpenAt(schedule, at('2027-01-04', '11:30'))).toBe(false);
    expect(isOpenAt(schedule, at('2027-01-04', '12:30'))).toBe(true);
  });

  it.each([
    ['25:00', '26:00', false],
    ['18:00', '02:00', false],
    ['18:00', '18:00', false],
    ['18:00', '20:00', true],
  ])('rejects invalid interval %s–%s next=%s', (open, close, next) => {
    const schedule = empty();
    schedule.exceptions = [{ id: 'bad', startDate: '2026-12-27', endDate: '2026-12-27', closed: false, intervals: [interval(open, close, next)], note: '' }];
    expect(validateOpeningHours(schedule).length).toBeGreaterThan(0);
  });

  it('rejects overlapping intervals, duplicate single dates, overlapping periods and reversed dates', () => {
    const overlapping = empty();
    overlapping.weekly = [{ id: 'monday', weekday: 1, closed: false, intervals: [interval('08:00', '12:00'), interval('11:00', '14:00')] }];
    expect(validateOpeningHours(overlapping).join(' ')).toContain('overlappe');
    const periods = empty();
    periods.exceptions = [
      { id: 'a', startDate: '2026-12-24', endDate: '2026-12-28', closed: true, intervals: [], note: '' },
      { id: 'b', startDate: '2026-12-27', endDate: '2026-12-30', closed: true, intervals: [], note: '' },
      { id: 'c', startDate: '2026-12-31', endDate: '2026-12-30', closed: true, intervals: [], note: '' },
    ];
    expect(validateOpeningHours(periods).length).toBeGreaterThanOrEqual(2);
  });

  it('rejects impossible dates and closed days with intervals', () => {
    const schedule = empty();
    schedule.exceptions = [{ id: 'bad', startDate: '2026-02-30', endDate: '2026-02-30', closed: true, intervals: [interval('10:00', '11:00')], note: '' }];
    expect(validateOpeningHours(schedule).length).toBeGreaterThanOrEqual(2);
  });

  it('formats closed, unknown and next-day text in all six languages', () => {
    const schedule = empty();
    schedule.exceptions = [{ id: 'open', startDate: '2026-12-27', endDate: '2026-12-27', closed: false, intervals: [interval('18:00', '02:00', true)], note: '' }];
    for (const locale of ['no', 'en', 'de', 'nl', 'da', 'sv'] as const) {
      expect(formatOpeningDay(locale, resolveOpeningDay(schedule, '2026-12-27'))).toContain('18:00–02:00');
      expect(formatOpeningDay(locale, resolveOpeningDay(empty(), '2026-12-27')).length).toBeGreaterThan(0);
      expect(formatFoodPrice(locale, 189)).toContain('189');
    }
  });
});

describe('date exceptions typed with the keyboard', () => {
  it('rejects half-typed years and names the exception in plain Norwegian', async () => {
    const { validateOpeningHours, isEditorDate, exceptionLabel } = await import('./openingHours');
    expect(isEditorDate('0202-12-24')).toBe(false);
    expect(isEditorDate('2026-12-24')).toBe(true);
    const issues = validateOpeningHours({ weekly: [], exceptions: [
      { id: 'a', startDate: '0202-12-24', endDate: '0202-12-24', closed: false, intervals: [{ id: 'i', open: '10:00', close: '12:00', closesNextDay: false }], note: '' },
    ] });
    expect(issues).toEqual(['Datounntak uten gyldig dato: velg fra- og til-dato (år mellom 2000 og 2099).']);
    expect(exceptionLabel({ startDate: '2026-12-24', endDate: '2026-12-24' })).toBe('Datounntak 24.12.2026');
    expect(exceptionLabel({ startDate: '2026-12-24', endDate: '2026-12-31' })).toBe('Datounntak 24.12.2026–31.12.2026');
  });
});
