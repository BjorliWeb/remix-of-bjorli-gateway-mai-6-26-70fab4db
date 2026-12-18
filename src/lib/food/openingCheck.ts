import { sameContent } from './content';
import type { OpeningSchedule, TimeInterval } from './types';
import { addDays, isIsoDate, resolveOpeningDay, type LocalDateTime, type ResolvedOpeningDay } from './openingHours';

const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
export const clock = (value: string) => value.replace(':', '.');
const WEEKDAY = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];

/**
 * «Test åpningstidene dine»: what a visitor would be told for one Oslo-local
 * moment. Pure calculation – nothing is saved or published. Missing hours are
 * never reported as closed.
 */
export type OpeningCheck =
  | { kind: 'open'; closesAt: string; closesNextDay: boolean; fromPreviousDay: boolean; source: ResolvedOpeningDay['source'] }
  | { kind: 'closed'; reason: 'outside_hours' | 'closed_day'; source: ResolvedOpeningDay['source'] }
  | { kind: 'missing' }
  | { kind: 'invalid' };

export function checkOpeningAt(schedule: OpeningSchedule, at: LocalDateTime): OpeningCheck {
  if (!isIsoDate(at.date) || !TIME.test(at.time)) return { kind: 'invalid' };
  const now = minutes(at.time);
  const valid = (i: TimeInterval) => TIME.test(i.open) && TIME.test(i.close);
  const yesterday = resolveOpeningDay(schedule, addDays(at.date, -1));
  const carry = !yesterday.closed && yesterday.intervals.filter(valid).find((i) => i.closesNextDay && now < minutes(i.close));
  if (carry) return { kind: 'open', closesAt: carry.close, closesNextDay: false, fromPreviousDay: true, source: yesterday.source };
  const today = resolveOpeningDay(schedule, at.date);
  if (today.source === 'unspecified') return { kind: 'missing' };
  if (today.closed) return { kind: 'closed', reason: 'closed_day', source: today.source };
  const current = today.intervals.filter(valid).find((i) => {
    const start = minutes(i.open);
    const end = minutes(i.close) + (i.closesNextDay ? 1440 : 0);
    return start <= now && now < end;
  });
  if (current) return { kind: 'open', closesAt: current.close, closesNextDay: current.closesNextDay, fromPreviousDay: false, source: today.source };
  if (today.intervals.length === 0) return { kind: 'missing' };
  return { kind: 'closed', reason: 'outside_hours', source: today.source };
}

const SOURCE: Record<ResolvedOpeningDay['source'], string> = {
  weekly: 'fra de faste åpningstidene',
  'single-exception': 'fra et datounntak',
  'period-exception': 'fra et datounntak for en periode',
  unspecified: '',
};

export function describeOpeningCheck(check: OpeningCheck): { label: string; detail: string } {
  switch (check.kind) {
    case 'open':
      return {
        label: 'Åpent',
        detail: check.fromPreviousDay
          ? `Åpent fra kvelden før. Stenger kl. ${clock(check.closesAt)}.`
          : `Stenger kl. ${clock(check.closesAt)}${check.closesNextDay ? ' natt til neste dag' : ''}. Tiden kommer ${SOURCE[check.source]}.`,
      };
    case 'closed':
      return {
        label: 'Stengt',
        detail: check.reason === 'closed_day'
          ? `Dagen er registrert som stengt ${SOURCE[check.source]}.`
          : `Tidspunktet er utenfor de registrerte åpningstidene ${SOURCE[check.source]}.`,
      };
    case 'missing':
      return { label: 'Åpningstider mangler', detail: 'Ingen åpningstider er registrert for denne datoen. Besøkende får vite at tiden ikke er oppgitt – ikke at stedet er stengt.' };
    default:
      return { label: 'Velg dato og klokkeslett', detail: 'Fyll inn en gyldig dato og et klokkeslett.' };
  }
}

const formatDay = (day: ResolvedOpeningDay) => day.source === 'unspecified' ? 'ikke registrert'
  : day.closed ? 'stengt'
  : day.intervals.map((i) => `${clock(i.open)}–${clock(i.close)}${i.closesNextDay ? ' (neste dag)' : ''}`).join(', ');
const hasHours = (day: ResolvedOpeningDay) => !day.closed && day.intervals.length > 0;
const shortDate = (date: string) => new Intl.DateTimeFormat('nb-NO', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' })
  .format(new Date(`${date}T12:00:00Z`));

/**
 * Plain-language list of previously registered opening hours that a change
 * removes or overrides, shown before saving. Weekly days are compared once per
 * weekday; dates are checked for the next `days` days from `today`.
 */
export function removedOpeningHours(before: OpeningSchedule, after: OpeningSchedule, today: string, days = 120): string[] {
  const out: string[] = [];
  for (let weekday = 1; weekday <= 7; weekday += 1) {
    const old = before.weekly.find((d) => d.weekday === weekday);
    const now = after.weekly.find((d) => d.weekday === weekday);
    if (old && !old.closed && old.intervals.length && (!now || now.closed || now.intervals.length === 0)) {
      const was = old.intervals.map((i) => `${clock(i.open)}–${clock(i.close)}`).join(', ');
      out.push(`Fast åpningstid ${WEEKDAY[weekday - 1]} (${was}) fjernes – blir ${now ? 'stengt' : 'ikke registrert'}.`);
    }
  }
  if (!isIsoDate(today)) return out;
  const weeklyReported = new Set(out.map((line) => line));
  for (let i = 0; i < days; i += 1) {
    const date = addDays(today, i);
    const was = resolveOpeningDay(before, date);
    const now = resolveOpeningDay(after, date);
    if (!hasHours(was) || sameContent(was.intervals, now.intervals) && was.closed === now.closed) continue;
    // A weekly removal is already listed once; only report dates where an exception is involved.
    if (was.source === 'weekly' && now.source !== 'single-exception' && now.source !== 'period-exception') continue;
    const reason = now.source === 'single-exception' || now.source === 'period-exception'
      ? `et datounntak erstatter hele dagen (${formatDay(was)} → ${formatDay(now)})`
      : `åpningstiden ${formatDay(was)} fjernes (blir ${formatDay(now)})`;
    out.push(`${shortDate(date)}: ${reason}.`);
    if (out.length - weeklyReported.size >= 10) { out.push('… og flere datoer.'); break; }
  }
  return out;
}
