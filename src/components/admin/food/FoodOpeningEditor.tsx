import { useMemo, useState } from 'react';
import { CalendarPlus, Copy, Plus, Trash2 } from 'lucide-react';
import { osloToday } from '@/lib/openingHours/season';
import { copyExceptionToDates, datesInRange, partitionExceptions } from '@/lib/food/editorTools';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import type { FoodVenueContent, OpeningException, TimeInterval, WeeklyOpening } from '@/lib/food/types';
import { formatOpeningDay, isOpenAt, resolveOpeningDay, validateOpeningHours } from '@/lib/food/openingHours';

const WEEKDAYS = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'];
const uid = () => crypto.randomUUID();
const SHORT_WEEKDAY = ['Man.', 'Tir.', 'Ons.', 'Tor.', 'Fre.', 'Lør.', 'Søn.'];
const shortDate = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  return `${SHORT_WEEKDAY[(d.getUTCDay() + 6) % 7]} ${new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d)}`;
};
const blankInterval = (): TimeInterval => ({ id: uid(), open: '', close: '', closesNextDay: false });

interface Props { venue: FoodVenueContent; onChange: (venue: FoodVenueContent) => void }

export function FoodOpeningEditor({ venue, onChange }: Props) {
  const [previewDate, setPreviewDate] = useState('2026-12-27');
  const [previewTime, setPreviewTime] = useState('23:30');
  const issues = useMemo(() => validateOpeningHours(venue.opening), [venue.opening]);
  const update = (opening: FoodVenueContent['opening']) => onChange({ ...venue, opening });
  const updateWeekday = (id: string, patch: Partial<WeeklyOpening>) => update({
    ...venue.opening, weekly: venue.opening.weekly.map((day) => day.id === id ? { ...day, ...patch } : day),
  });
  const updateException = (id: string, patch: Partial<OpeningException>) => update({
    ...venue.opening, exceptions: venue.opening.exceptions.map((item) => item.id === id ? { ...item, ...patch } : item),
  });
  const today = osloToday();
  const { upcoming, expired } = useMemo(() => partitionExceptions(venue.opening.exceptions, today), [venue.opening.exceptions, today]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [copyFor, setCopyFor] = useState<string | null>(null);
  const [copyStart, setCopyStart] = useState('');
  const [copyEnd, setCopyEnd] = useState('');
  const [copyList, setCopyList] = useState('');
  const addException = () => {
    const id = uid();
    update({ ...venue.opening, exceptions: [...venue.opening.exceptions, { id, startDate: '', endDate: '', closed: false, intervals: [blankInterval()], note: '' }] });
    setOpenId(id);
  };
  const duplicate = (item: OpeningException) => {
    const [copy] = copyExceptionToDates(item, [item.startDate], uid);
    const next = copy ? { ...copy, endDate: item.endDate } : { ...item, id: uid() };
    update({ ...venue.opening, exceptions: [...venue.opening.exceptions, next] });
    setOpenId(next.id);
  };
  const applyCopy = (item: OpeningException) => {
    const dates = [...datesInRange(copyStart, copyEnd || copyStart), ...copyList.split(/[\s,;]+/).filter(Boolean)];
    const copies = copyExceptionToDates(item, dates, uid);
    if (copies.length) update({ ...venue.opening, exceptions: [...venue.opening.exceptions, ...copies] });
    setCopyFor(null); setCopyStart(''); setCopyEnd(''); setCopyList('');
  };
  const summary = (item: OpeningException) => {
    const label = !item.startDate ? 'Ny dato – velg dato' : item.startDate === item.endDate || !item.endDate ? shortDate(item.startDate) : `${shortDate(item.startDate)} – ${shortDate(item.endDate)}`;
    const hours = item.closed ? 'Stengt' : item.intervals.length ? item.intervals.map((i) => `${i.open.replace(':', '.') || '–'}–${i.close.replace(':', '.') || '–'}${i.closesNextDay ? ' (+1 dag)' : ''}`).join(', ') : 'Ingen tid valgt';
    return { label, hours };
  };
  const renderRow = (exception: OpeningException) => {
    const open = openId === exception.id;
    const { label, hours } = summary(exception);
    return (
      <li key={exception.id} data-exception-id={exception.id}>
        <button type="button" className="w-full min-h-12 px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-left hover:bg-muted/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" aria-expanded={open} aria-controls={`${exception.id}-panel`} onClick={() => setOpenId(open ? null : exception.id)}>
          <span className="font-semibold min-w-[11rem]">{label}</span>
          <span className="flex-1 text-sm">{hours}{exception.note && <span className="text-muted-foreground"> · {exception.note}</span>}</span>
          <span className="text-sm underline underline-offset-4">{open ? 'Lukk' : 'Rediger'}</span>
        </button>
        {open && (
          <div id={`${exception.id}-panel`} className="px-4 pb-4 pt-2 space-y-4 bg-muted/20">
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label htmlFor={`${exception.id}-start`}>Fra dato</Label><Input id={`${exception.id}-start`} type="date" value={exception.startDate} onChange={(e) => updateException(exception.id, { startDate: e.target.value, endDate: !exception.endDate || exception.endDate < e.target.value ? e.target.value : exception.endDate })} /></div>
              <div><Label htmlFor={`${exception.id}-end`}>Til og med dato</Label><Input id={`${exception.id}-end`} type="date" value={exception.endDate} min={exception.startDate || undefined} onChange={(e) => updateException(exception.id, { endDate: e.target.value })} /><p className="text-xs text-muted-foreground mt-1">Velg en senere dato for å bruke samme tid i en hel periode.</p></div>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <Checkbox checked={exception.closed} onCheckedChange={(checked) => updateException(exception.id, { closed: checked === true, intervals: checked === true ? [] : exception.intervals.length ? exception.intervals : [blankInterval()] })} />
              Stengt hele dagen / perioden
            </label>
            {!exception.closed && exception.intervals.map((interval, index) => (
              <IntervalEditor key={interval.id} interval={interval} label={`Unntak intervall ${index + 1}`}
                onChange={(next) => updateException(exception.id, { intervals: exception.intervals.map((item) => item.id === next.id ? next : item) })}
                onRemove={() => updateException(exception.id, { intervals: exception.intervals.filter((item) => item.id !== interval.id) })} />
            ))}
            {!exception.closed && <Button type="button" size="sm" variant="outline" onClick={() => updateException(exception.id, { intervals: [...exception.intervals, blankInterval()] })}><Plus /> Legg til intervall</Button>}
            <div><Label htmlFor={`${exception.id}-note`}>Kort merknad (valgfri)</Label><Input id={`${exception.id}-note`} value={exception.note} maxLength={500} onChange={(e) => updateException(exception.id, { note: e.target.value })} /></div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => duplicate(exception)}><Copy /> Dupliser</Button>
              <Button type="button" size="sm" variant="outline" aria-expanded={copyFor === exception.id} onClick={() => setCopyFor(copyFor === exception.id ? null : exception.id)}><CalendarPlus /> Kopier til flere dager</Button>
              <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => update({ ...venue.opening, exceptions: venue.opening.exceptions.filter((item) => item.id !== exception.id) })}><Trash2 /> Fjern unntaket</Button>
            </div>
            {copyFor === exception.id && (
              <div className="rounded-md border border-border bg-card p-3 space-y-3">
                <p className="text-sm">Samme åpningstid og merknad legges inn som egne datoer. Velg en periode, skriv enkeltdatoer, eller begge.</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div><Label htmlFor={`${exception.id}-copy-start`}>Fra dato</Label><Input id={`${exception.id}-copy-start`} type="date" value={copyStart} onChange={(e) => setCopyStart(e.target.value)} /></div>
                  <div><Label htmlFor={`${exception.id}-copy-end`}>Til og med dato</Label><Input id={`${exception.id}-copy-end`} type="date" value={copyEnd} min={copyStart || undefined} onChange={(e) => setCopyEnd(e.target.value)} /></div>
                </div>
                <div><Label htmlFor={`${exception.id}-copy-list`}>Enkeltdatoer (valgfritt, f.eks. 2026-12-26, 2027-01-01)</Label><Input id={`${exception.id}-copy-list`} value={copyList} onChange={(e) => setCopyList(e.target.value)} /></div>
                <Button type="button" size="sm" onClick={() => applyCopy(exception)}>Legg til kopier</Button>
              </div>
            )}
          </div>
        )}
      </li>
    );
  };
  const previewDay = useMemo(() => {
    try { return resolveOpeningDay(venue.opening, previewDate); } catch { return null; }
  }, [venue.opening, previewDate]);
  let previewOpen = false;
  try { if (previewDay) previewOpen = isOpenAt(venue.opening, { date: previewDate, time: previewTime }); } catch { /* invalid incomplete input */ }

  return (
    <div className="space-y-8">
      <section aria-labelledby="food-weekly-heading" className="space-y-4">
        <div>
          <h3 id="food-weekly-heading" className="font-display text-xl font-semibold">Ordinær ukeplan</h3>
          <p className="text-sm text-muted-foreground mt-1">La dager være stengt til du har bekreftede tider. Datounntak under overstyrer ukeplanen.</p>
        </div>
        {venue.opening.weekly.length === 0 ? (
          <Button type="button" variant="outline" onClick={() => update({
            ...venue.opening,
            weekly: WEEKDAYS.map((_, index) => ({ id: uid(), weekday: index + 1, closed: true, intervals: [] })),
          })}><Plus /> Opprett ukeplan</Button>
        ) : (
          <div className="space-y-3">
            {[...venue.opening.weekly].sort((a, b) => a.weekday - b.weekday).map((day) => (
              <div key={day.id} className="rounded-lg border border-border p-4 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <h4 className="font-semibold">{WEEKDAYS[day.weekday - 1]}</h4>
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <Checkbox checked={day.closed} onCheckedChange={(checked) => updateWeekday(day.id, { closed: checked === true, intervals: checked === true ? [] : day.intervals.length ? day.intervals : [blankInterval()] })} />
                    Stengt hele dagen
                  </label>
                </div>
                {!day.closed && day.intervals.map((interval, index) => (
                  <IntervalEditor key={interval.id} interval={interval} label={`${WEEKDAYS[day.weekday - 1]} intervall ${index + 1}`}
                    onChange={(next) => updateWeekday(day.id, { intervals: day.intervals.map((item) => item.id === next.id ? next : item) })}
                    onRemove={() => updateWeekday(day.id, { intervals: day.intervals.filter((item) => item.id !== interval.id) })} />
                ))}
                {!day.closed && <Button type="button" size="sm" variant="outline" onClick={() => updateWeekday(day.id, { intervals: [...day.intervals, blankInterval()] })}><Plus /> Legg til intervall</Button>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="food-exceptions-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 id="food-exceptions-heading" className="font-display text-xl font-semibold">Datounntak og stengte dager</h3>
            <p className="text-sm text-muted-foreground mt-1">En enkelt dato vinner over en periode. Ukeplanen gjelder automatisk igjen etterpå.</p>
          </div>
          <Button type="button" variant="outline" onClick={addException}><Plus /> Legg til datounntak</Button>
        </div>
        {upcoming.length === 0 && <p className="text-sm text-muted-foreground">Ingen kommende unntak registrert.</p>}
        {upcoming.length > 0 && <ul className="divide-y divide-border rounded-lg border border-border">{upcoming.map(renderRow)}</ul>}
        {expired.length > 0 && (
          <details className="rounded-lg border border-border">
            <summary className="cursor-pointer min-h-11 flex items-center px-4 text-sm font-semibold">Utløpte datounntak ({expired.length})</summary>
            <ul className="divide-y divide-border border-t border-border">{expired.map(renderRow)}</ul>
          </details>
        )}
      </section>

      {issues.length > 0 && (
        <div role="alert" className="rounded-lg border border-destructive bg-destructive/10 p-4">
          <h3 className="font-semibold text-destructive">Kontroller åpningstidene</h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-foreground space-y-1">{issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>
        </div>
      )}

      <section aria-labelledby="food-time-preview" className="rounded-lg bg-muted/50 p-4 space-y-4">
        <h3 id="food-time-preview" className="font-display text-lg font-semibold">Kontroller en dato og et klokkeslett</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><Label htmlFor="food-preview-date">Dato</Label><Input id="food-preview-date" type="date" value={previewDate} onChange={(e) => setPreviewDate(e.target.value)} /></div>
          <div><Label htmlFor="food-preview-time">Klokkeslett i Norge</Label><Input id="food-preview-time" type="time" value={previewTime} onChange={(e) => setPreviewTime(e.target.value)} /></div>
        </div>
        {previewDay && <p className="text-sm" aria-live="polite"><strong>{formatOpeningDay('no', previewDay)}</strong><br />{previewOpen ? 'Åpent på dette tidspunktet.' : 'Ikke åpent på dette tidspunktet.'}</p>}
      </section>
    </div>
  );
}

function IntervalEditor({ interval, label, onChange, onRemove }: { interval: TimeInterval; label: string; onChange: (next: TimeInterval) => void; onRemove: () => void }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-[1fr_1fr_auto_auto] items-end gap-3" aria-label={label}>
      <div><Label htmlFor={`${interval.id}-open`}>Åpner</Label><Input id={`${interval.id}-open`} type="time" value={interval.open} onChange={(e) => onChange({ ...interval, open: e.target.value })} /></div>
      <div><Label htmlFor={`${interval.id}-close`}>Stenger</Label><Input id={`${interval.id}-close`} type="time" value={interval.close} onChange={(e) => onChange({ ...interval, close: e.target.value })} /></div>
      <label className="col-span-2 md:col-span-1 flex min-h-11 items-center gap-2 text-sm whitespace-nowrap"><Checkbox checked={interval.closesNextDay} onCheckedChange={(checked) => onChange({ ...interval, closesNextDay: checked === true })} /> Neste dag</label>
      <Button type="button" size="icon" variant="ghost" onClick={onRemove} aria-label={`Fjern ${label}`}><Trash2 /></Button>
    </div>
  );
}
