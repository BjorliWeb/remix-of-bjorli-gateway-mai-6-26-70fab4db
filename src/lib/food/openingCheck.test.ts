import { describe, expect, it } from 'vitest';
import { checkOpeningAt, describeOpeningCheck, removedOpeningHours } from './openingCheck';
import type { OpeningException, OpeningSchedule } from './types';

const iv = (open: string, close: string, closesNextDay = false) => ({ id: `${open}-${close}`, open, close, closesNextDay });
const ex = (startDate: string, endDate: string, closed: boolean, intervals = [iv('12:00', '15:00')]): OpeningException =>
  ({ id: `${startDate}-${endDate}`, startDate, endDate, closed, intervals: closed ? [] : intervals, note: '' });
// 2026-12-16 is a Wednesday.
const wednesday: OpeningSchedule = { weekly: [{ id: 'w3', weekday: 3, closed: false, intervals: [iv('10:00', '17:00')] }], exceptions: [] };

describe('Test åpningstidene dine', () => {
  it('shows open with the correct closing time (Europe/Oslo local input)', () => {
    const check = checkOpeningAt(wednesday, { date: '2026-12-16', time: '12:00' });
    expect(check).toMatchObject({ kind: 'open', closesAt: '17:00', fromPreviousDay: false, source: 'weekly' });
    expect(describeOpeningCheck(check)).toEqual({ label: 'Åpent', detail: 'Stenger kl. 17.00. Tiden kommer fra de faste åpningstidene.' });
  });
  it('shows closed outside registered hours, and at the exact closing minute', () => {
    expect(checkOpeningAt(wednesday, { date: '2026-12-16', time: '09:59' })).toMatchObject({ kind: 'closed', reason: 'outside_hours' });
    expect(checkOpeningAt(wednesday, { date: '2026-12-16', time: '17:00' })).toMatchObject({ kind: 'closed', reason: 'outside_hours' });
  });
  it('never presents missing hours as closed', () => {
    const check = checkOpeningAt(wednesday, { date: '2026-12-17', time: '12:00' });
    expect(check).toEqual({ kind: 'missing' });
    expect(describeOpeningCheck(check).label).toBe('Åpningstider mangler');
    expect(describeOpeningCheck(check).detail).not.toMatch(/^Stengt/);
    expect(checkOpeningAt({ weekly: [], exceptions: [] }, { date: '2026-12-16', time: '12:00' })).toEqual({ kind: 'missing' });
  });
  it('shows explicitly closed days as closed', () => {
    const closed = { ...wednesday, exceptions: [ex('2026-12-16', '2026-12-16', true)] };
    expect(checkOpeningAt(closed, { date: '2026-12-16', time: '12:00' })).toMatchObject({ kind: 'closed', reason: 'closed_day', source: 'single-exception' });
  });
  it('lets a date exception replace the whole weekly day', () => {
    const replaced = { ...wednesday, exceptions: [ex('2026-12-16', '2026-12-16', false, [iv('12:00', '15:00')])] };
    expect(checkOpeningAt(replaced, { date: '2026-12-16', time: '10:30' })).toMatchObject({ kind: 'closed', reason: 'outside_hours', source: 'single-exception' });
    expect(checkOpeningAt(replaced, { date: '2026-12-16', time: '13:00' })).toMatchObject({ kind: 'open', closesAt: '15:00' });
  });
  it('continues past midnight from the day before, even into a missing or closed day', () => {
    const late = { weekly: [], exceptions: [ex('2026-12-26', '2026-12-26', false, [iv('18:00', '02:00', true)]), ex('2026-12-27', '2026-12-27', true)] };
    expect(checkOpeningAt(late, { date: '2026-12-26', time: '23:30' })).toMatchObject({ kind: 'open', closesAt: '02:00', closesNextDay: true });
    expect(describeOpeningCheck(checkOpeningAt(late, { date: '2026-12-26', time: '23:30' })).detail).toMatch(/natt til neste dag/);
    expect(checkOpeningAt(late, { date: '2026-12-27', time: '01:30' })).toMatchObject({ kind: 'open', fromPreviousDay: true, closesAt: '02:00' });
    expect(checkOpeningAt(late, { date: '2026-12-27', time: '02:00' })).toMatchObject({ kind: 'closed', reason: 'closed_day' });
    const intoMissing = { weekly: [], exceptions: [ex('2026-12-26', '2026-12-26', false, [iv('18:00', '02:00', true)])] };
    expect(checkOpeningAt(intoMissing, { date: '2026-12-27', time: '01:00' })).toMatchObject({ kind: 'open', fromPreviousDay: true });
    expect(checkOpeningAt(intoMissing, { date: '2026-12-27', time: '03:00' })).toEqual({ kind: 'missing' });
  });
  it('handles several opening times on the same day', () => {
    const split = { weekly: [{ id: 'w3', weekday: 3, closed: false, intervals: [iv('11:00', '14:00'), iv('17:00', '22:00')] }], exceptions: [] };
    expect(checkOpeningAt(split, { date: '2026-12-16', time: '15:00' })).toMatchObject({ kind: 'closed', reason: 'outside_hours' });
    expect(checkOpeningAt(split, { date: '2026-12-16', time: '18:00' })).toMatchObject({ kind: 'open', closesAt: '22:00' });
  });
  it('reports incomplete input instead of guessing', () => {
    expect(checkOpeningAt(wednesday, { date: '', time: '12:00' })).toEqual({ kind: 'invalid' });
    expect(checkOpeningAt(wednesday, { date: '2026-12-16', time: '' })).toEqual({ kind: 'invalid' });
  });
});

describe('summary before saving', () => {
  it('lists a removed weekly day once', () => {
    const lines = removedOpeningHours(wednesday, { weekly: [], exceptions: [] }, '2026-12-14');
    expect(lines).toEqual(['Fast åpningstid onsdag (10.00–17.00) fjernes – blir ikke registrert.']);
    expect(removedOpeningHours(wednesday, { weekly: [{ id: 'w3', weekday: 3, closed: true, intervals: [] }], exceptions: [] }, '2026-12-14'))
      .toEqual(['Fast åpningstid onsdag (10.00–17.00) fjernes – blir stengt.']);
  });
  it('warns that a new date exception replaces the whole ordinary day', () => {
    const lines = removedOpeningHours(wednesday, { ...wednesday, exceptions: [ex('2026-12-23', '2026-12-23', false, [iv('12:00', '15:00')])] }, '2026-12-14');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/23\. desember: et datounntak erstatter hele dagen \(10\.00–17\.00 → 12\.00–15\.00\)/);
  });
  it('lists removed exceptions and says nothing when only hours are added', () => {
    const before = { weekly: [], exceptions: [ex('2026-12-24', '2026-12-24', false)] };
    expect(removedOpeningHours(before, { weekly: [], exceptions: [] }, '2026-12-14')[0]).toMatch(/åpningstiden 12\.00–15\.00 fjernes \(blir ikke registrert\)/);
    expect(removedOpeningHours({ weekly: [], exceptions: [] }, wednesday, '2026-12-14')).toEqual([]);
    expect(removedOpeningHours(wednesday, wednesday, '2026-12-14')).toEqual([]);
  });
});
