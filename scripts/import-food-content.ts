/**
 * ONE-TIME source import. This is not a runtime fallback and must never run in
 * an ordinary build. The generated snapshot becomes the only public source for
 * managed food text, prices, times, media references and translations.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FJELLKAFE_COPY, FJELLKAFE_MENU_PDF, FJELLKAFE_PHONE_DISPLAY, FJELLKAFE_PHONE_HREF } from '../src/lib/fjellkafe/fjellkafeCopy';
import { eachDate, FJELLKAFE, isoWeekday } from '../src/lib/openingHours/season';
import { openingHoursCopy } from '../src/lib/openingHours/seasonView';
import type { Locale } from '../src/i18n/locales/types';
import { LOCALES } from '../src/i18n/locales/types';
import type { FoodImage, FoodMenuItem, FoodSnapshot, FoodTranslation, FoodVenueContent, OpeningException } from '../src/lib/food/types';

const revisionId = '10000000-0000-4000-8000-000000000001';
const translation = (name: string, shortDescription = '', description = '', practicalInfo = '', location = ''): FoodTranslation => ({
  name, shortDescription, description, practicalInfo, location, status: 'approved',
});
const record = <T,>(make: (locale: Locale) => T): Record<Locale, T> =>
  Object.fromEntries(LOCALES.map((locale) => [locale, make(locale)])) as Record<Locale, T>;
const image = (id: string, altKey: 'slopes' | 'pizza' | 'guest' | 'dining' | 'lounge' | 'cafe' | 'heiskroa' | 'fjellbua' | 'menu'): FoodImage => ({
  id, source: `builtin:${id}`, alt: record((locale) => FJELLKAFE_COPY[locale].alt[altKey]),
});

const novemberExceptions: OpeningException[] = eachDate(FJELLKAFE.november2026.start, FJELLKAFE.november2026.end).flatMap((date) => {
  const day = FJELLKAFE.november2026.days.find((item) => item.weekday === isoWeekday(date));
  if (!day) return [];
  return [{
    id: `november-${date}`, startDate: date, endDate: date, closed: false, note: '',
    intervals: [{ id: `november-${date}-main`, open: day.hours.open, close: day.hours.close, closesNextDay: day.hours.close <= day.hours.open }],
  }];
});

const fjellkafeMenu: FoodMenuItem[] = FJELLKAFE_COPY.no.pizzas.map((pizza, position) => ({
  id: ['margherita', 'diavola', 'sjogg', 'reinheimen', 'bla-pear', 'marinara-rinforzata'][position],
  position, visible: true, priceNok: pizza.price, allergens: [],
  translations: record((locale) => ({
    name: FJELLKAFE_COPY[locale].pizzas[position].name,
    description: FJELLKAFE_COPY[locale].pizzas[position].toppings,
  })),
}));

const fjellkafe: FoodVenueContent = {
  slug: 'fjellkafe', visible: true,
  translations: record((locale) => translation(
    FJELLKAFE_COPY[locale].heading, FJELLKAFE_COPY[locale].lede,
    FJELLKAFE_COPY[locale].body, FJELLKAFE_COPY[locale].glutenNote,
  )),
  images: [
    image('slopes', 'slopes'), image('pizza', 'pizza'), image('guest', 'guest'), image('dining', 'dining'),
    image('lounge', 'lounge'), image('cafe', 'cafe'), image('menu', 'menu'),
  ],
  menuPdf: FJELLKAFE_MENU_PDF, menuPdfLanguages: ['no'], menu: fjellkafeMenu,
  categories: [{ id: 'pizza', position: 0, names: record(() => 'Pizza') }],
  opening: { weekly: [], exceptions: novemberExceptions },
  openingText: record((locale) => `${openingHoursCopy(locale).fjellkafe} ${openingHoursCopy(locale).loungen}`),
  phoneDisplay: FJELLKAFE_PHONE_DISPLAY, phoneHref: FJELLKAFE_PHONE_HREF,
};

const otherCopy: Record<'loftet' | 'heiskroa' | 'fjellbua', Record<Locale, { name: string; text: string }>> = {
  loftet: {
    no: { name: 'Loftet', text: 'Loftet ligger i andre etasje i Bjorli Fjellkafe. Her kan det være bar, quiz, afterski, undervisning og andre arrangementer.' },
    en: { name: 'Loftet', text: 'Loftet is on the second floor of Bjorli Fjellkafe. It can host a bar, quiz nights, après-ski, teaching and other events.' },
    de: { name: 'Loftet', text: 'Loftet liegt im ersten Obergeschoss der Bjorli Fjellkafe. Hier kann es Bar, Quiz, Après-Ski, Unterricht und andere Veranstaltungen geben.' },
    nl: { name: 'Loftet', text: 'Loftet ligt op de eerste verdieping van Bjorli Fjellkafe. Hier kan een bar, quiz, après-ski, les of een ander evenement plaatsvinden.' },
    da: { name: 'Loftet', text: 'Loftet ligger på første sal i Bjorli Fjellkafe. Her kan der være bar, quiz, afterski, undervisning og andre arrangementer.' },
    sv: { name: 'Loftet', text: 'Loftet ligger på andra våningen i Bjorli Fjellkafe. Här kan det vara bar, quiz, afterski, undervisning och andra evenemang.' },
  },
  heiskroa: {
    no: { name: 'Heiskroa', text: 'Heiskroa videreføres som varmestue. Her kan du varme deg, vente på andre og ta en enkel pause i løpet av skidagen.' },
    en: { name: 'Heiskroa', text: 'Heiskroa carries on as a warm-up room. Pop in to warm up, wait for the others or take a simple break during your ski day.' },
    de: { name: 'Heiskroa', text: 'Heiskroa bleibt als Wärmestube erhalten. Hier können Sie sich aufwärmen, auf andere warten und eine einfache Pause im Skitag einlegen.' },
    nl: { name: 'Heiskroa', text: 'Heiskroa blijft een opwarmruimte. Hier kun je opwarmen, op anderen wachten en een eenvoudige pauze nemen tijdens de skidag.' },
    da: { name: 'Heiskroa', text: 'Heiskroa fortsætter som varmestue. Her kan du varme dig, vente på andre og tage en enkel pause i løpet af skidagen.' },
    sv: { name: 'Heiskroa', text: 'Heiskroa finns kvar som värmestuga. Här kan du värma dig, vänta på andra och ta en enkel paus under skiddagen.' },
  },
  fjellbua: {
    no: { name: 'Fjellbua – Bjorli', text: 'Fjellbua – Bjorli er serveringen ved Fjellheisen. Åpning avhenger av forholdene.' },
    en: { name: 'Fjellbua – Bjorli', text: 'Fjellbua – Bjorli serves food and drink by Fjellheisen. Opening depends on conditions.' },
    de: { name: 'Fjellbua – Bjorli', text: 'Fjellbua – Bjorli ist die Gastronomie am Fjellheisen. Ob geöffnet ist, hängt von den Bedingungen ab.' },
    nl: { name: 'Fjellbua – Bjorli', text: 'Fjellbua – Bjorli is de horeca bij de Fjellheisen. Of het open is, hangt af van de omstandigheden.' },
    da: { name: 'Fjellbua – Bjorli', text: 'Fjellbua – Bjorli er serveringen ved Fjellheisen. Åbning afhænger af forholdene.' },
    sv: { name: 'Fjellbua – Bjorli', text: 'Fjellbua – Bjorli är serveringen vid Fjellheisen. Öppettiderna beror på förhållandena.' },
  },
};

const otherVenue = (slug: 'loftet' | 'heiskroa' | 'fjellbua'): FoodVenueContent => ({
  slug, visible: true,
  translations: record((locale) => {
    const copy = otherCopy[slug][locale];
    return translation(copy.name, copy.text, copy.text);
  }),
  images: slug === 'heiskroa' ? [image('heiskroa', 'heiskroa')] : slug === 'fjellbua' ? [image('fjellbua', 'fjellbua')] : [],
  menuPdf: null, menuPdfLanguages: [], menu: [], categories: [],
  opening: { weekly: [], exceptions: [] }, openingText: record(() => ''), phoneDisplay: '', phoneHref: '',
});

const snapshot: FoodSnapshot = {
  schemaVersion: 1, revisionId,
  venues: [fjellkafe, otherVenue('loftet'), otherVenue('heiskroa'), otherVenue('fjellbua')],
};
const output = `${JSON.stringify(snapshot, null, 2)}\n`;
mkdirSync(resolve(process.cwd(), 'src/generated'), { recursive: true });
mkdirSync(resolve(process.cwd(), '.cache'), { recursive: true });
writeFileSync(resolve(process.cwd(), 'src/generated/food-content.json'), output);
writeFileSync(resolve(process.cwd(), '.cache/food-initial.json'), output);
console.log(`[food-import] first revision ${revisionId}: ${snapshot.venues.length} venues, ${fjellkafeMenu.length} menu items, ${novemberExceptions.length} dated November entries`);
