import { CalendarIcon, X } from 'lucide-react';
import { format } from 'date-fns';
import { nb, enUS, de, nl, da, sv } from 'date-fns/locale';
import { useLanguage } from '@/i18n/LanguageContext';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DateFilterProps {
  label: string;
  value: Date | undefined;
  onChange: (d: Date | undefined) => void;
  placeholder?: string;
}

const dateLocales = { no: nb, en: enUS, de, nl, da, sv };
const calendarText = {
  no: { placeholder: 'Velg dato', reset: 'Nullstill dato', previous: 'Forrige måned', next: 'Neste måned' },
  en: { placeholder: 'Select date', reset: 'Reset date', previous: 'Previous month', next: 'Next month' },
  de: { placeholder: 'Datum wählen', reset: 'Datum zurücksetzen', previous: 'Vorheriger Monat', next: 'Nächster Monat' },
  nl: { placeholder: 'Kies datum', reset: 'Datum wissen', previous: 'Vorige maand', next: 'Volgende maand' },
  da: { placeholder: 'Vælg dato', reset: 'Nulstil dato', previous: 'Forrige måned', next: 'Næste måned' },
  sv: { placeholder: 'Välj datum', reset: 'Återställ datum', previous: 'Föregående månad', next: 'Nästa månad' },
};

const DateFilter = ({ label, value, onChange, placeholder }: DateFilterProps) => {
  const { locale } = useLanguage();
  const text = calendarText[locale];
  return (
  <div className="flex items-center gap-2">
    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn('rounded-full text-xs font-semibold uppercase tracking-wider', !value && 'text-muted-foreground')}
        >
          <CalendarIcon className="h-3.5 w-3.5" />
          {value ? format(value, 'PPP', { locale: dateLocales[locale] }) : (placeholder ?? text.placeholder)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={dateLocales[locale]}
          labels={{ labelPrevious: () => text.previous, labelNext: () => text.next }}
          selected={value}
          onSelect={onChange}
          initialFocus
          className={cn('p-3 pointer-events-auto')}
        />
      </PopoverContent>
    </Popover>
    {value && (
      <button
        type="button"
        onClick={() => onChange(undefined)}
        className="text-muted-foreground hover:text-foreground"
        aria-label={text.reset}
      >
        <X className="h-4 w-4" />
      </button>
    )}
  </div>
  );
};

export default DateFilter;