import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageContext } from '@/i18n/languageContextCore';
import { dictionaries, translations, type Locale } from '@/i18n/translations';
import DateFilter from './DateFilter';

const cases = [
  ['no', '18. desember 2026', 'Nullstill dato', 'Velg dato'],
  ['en', 'December 18th, 2026', 'Reset date', 'Select date'],
  ['de', '18. Dezember 2026', 'Datum zurücksetzen', 'Datum wählen'],
  ['nl', '18 december 2026', 'Datum wissen', 'Kies datum'],
  ['da', '18. december 2026', 'Nulstil dato', 'Vælg dato'],
  ['sv', '18 december 2026', 'Återställ datum', 'Välj datum'],
] as const;

function renderFilter(locale: Locale, value?: Date) {
  const onChange = vi.fn();
  const result = render(<LanguageContext.Provider value={{ locale, setLocale: () => {}, d: dictionaries[locale], t: translations[locale === 'no' ? 'no' : 'en'] as never }}>
    <DateFilter label="Date" value={value} onChange={onChange} />
  </LanguageContext.Provider>);
  return { ...result, onChange };
}

describe('DateFilter visitor language', () => {
  it.each(cases)('%s formats selected dates and clears them', (locale, date, reset) => {
    const { onChange, unmount } = renderFilter(locale, new Date(2026, 11, 18));
    expect(screen.getByRole('button', { name: date })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: reset }));
    expect(onChange).toHaveBeenCalledWith(undefined);
    unmount();
  });
  it.each(cases)('%s uses a translated empty-date prompt', (locale, _date, _reset, placeholder) => {
    const { unmount } = renderFilter(locale);
    expect(screen.getByRole('button', { name: placeholder })).toBeTruthy();
    unmount();
  });
});
