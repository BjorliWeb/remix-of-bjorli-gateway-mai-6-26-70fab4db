import type { Locale } from '@/i18n/locales/types';

/**
 * Intersport Bjorli ski school prices, from the owner's price sheet
 * (owner, 18.12.2026: the prices apply to the current season, 2026/2027).
 * All prices in NOK, excluding equipment and any lift pass.
 */
export const SKI_SCHOOL_SEASON = '2026/2027';

export const PRIVATE_LESSONS = [
  { minutes: 50, onePerson: 595, extraPerson: 295 },
  { minutes: 90, onePerson: 995, extraPerson: 495 },
  { minutes: 120, onePerson: 1195, extraPerson: 595 },
  { minutes: 180, onePerson: 1495, extraPerson: 695 },
] as const;

export const MINI_SKI_SCHOOL_PRICE = 395;
export const FAMILY_PACKAGE_PRICE = 2500;

export interface SkiSchoolPriceCopy {
  heading: string;
  season: string;
  privateHeading: string;
  duration: string;
  onePerson: string;
  extraPerson: string;
  minutes: (m: number) => string;
  miniHeading: string;
  miniText: string;
  familyHeading: string;
  familyText: string;
  note: string;
  booking: string;
}

const hours = (h: number, one: string, many: string) => `${h} ${h === 1 ? one : many}`;

export const SKI_SCHOOL_PRICE_COPY: Record<Locale, SkiSchoolPriceCopy> = {
  no: {
    heading: 'Skiskole – priser', season: `Sesongen ${SKI_SCHOOL_SEASON}`,
    privateHeading: 'Privattimer (ski og snowboard)', duration: 'Tid', onePerson: '1 person', extraPerson: 'Per ekstra person',
    minutes: (m) => (m < 120 ? `${m} min` : hours(m / 60, 'time', 'timer')),
    miniHeading: 'Miniskiskole (ski)', miniText: 'Barn 3–5 år, privat leksjon 30 min (ett barn)',
    familyHeading: 'Familiepakke 3 timer (ski og snowboard)',
    familyText: '1–3 voksne eller 1–4 barn, sammen eller hver for seg, på ski eller snowboard i 3 timer. Samlet pris for alle.',
    note: 'Alle priser er ekskl. utstyr og eventuelt heiskort.',
    booking: 'Skiskole må bestilles minst tre dager før ønsket dato.',
  },
  en: {
    heading: 'Ski school – prices', season: `Season ${SKI_SCHOOL_SEASON}`,
    privateHeading: 'Private lessons (ski and snowboard)', duration: 'Duration', onePerson: '1 person', extraPerson: 'Each extra person',
    minutes: (m) => (m < 120 ? `${m} min` : hours(m / 60, 'hour', 'hours')),
    miniHeading: 'Mini ski school (ski)', miniText: 'Children aged 3–5, private 30-minute lesson (one child)',
    familyHeading: 'Family package, 3 hours (ski and snowboard)',
    familyText: '1–3 adults or 1–4 children, together or separately, on skis or snowboard for 3 hours. Total price for everyone.',
    note: 'All prices exclude equipment and any lift pass.',
    booking: 'Ski school must be booked at least three days before the date you want.',
  },
  de: {
    heading: 'Skischule – Preise', season: `Saison ${SKI_SCHOOL_SEASON}`,
    privateHeading: 'Privatstunden (Ski und Snowboard)', duration: 'Dauer', onePerson: '1 Person', extraPerson: 'Jede weitere Person',
    minutes: (m) => (m < 120 ? `${m} Min.` : hours(m / 60, 'Stunde', 'Stunden')),
    miniHeading: 'Mini-Skischule (Ski)', miniText: 'Kinder von 3–5 Jahren, Privatstunde 30 Min. (ein Kind)',
    familyHeading: 'Familienpaket 3 Stunden (Ski und Snowboard)',
    familyText: '1–3 Erwachsene oder 1–4 Kinder, zusammen oder einzeln, 3 Stunden auf Ski oder Snowboard. Gesamtpreis für alle.',
    note: 'Alle Preise ohne Ausrüstung und ggf. Skipass.',
    booking: 'Die Skischule muss mindestens drei Tage vor dem gewünschten Datum gebucht werden.',
  },
  nl: {
    heading: 'Skischool – prijzen', season: `Seizoen ${SKI_SCHOOL_SEASON}`,
    privateHeading: 'Privélessen (ski en snowboard)', duration: 'Duur', onePerson: '1 persoon', extraPerson: 'Per extra persoon',
    minutes: (m) => (m < 120 ? `${m} min` : `${m / 60} uur`),
    miniHeading: 'Mini-skischool (ski)', miniText: 'Kinderen van 3–5 jaar, privéles van 30 min (één kind)',
    familyHeading: 'Gezinspakket 3 uur (ski en snowboard)',
    familyText: '1–3 volwassenen of 1–4 kinderen, samen of apart, 3 uur op ski’s of snowboard. Totaalprijs voor iedereen.',
    note: 'Alle prijzen zijn exclusief uitrusting en eventuele skipas.',
    booking: 'De skischool moet minstens drie dagen voor de gewenste datum worden geboekt.',
  },
  da: {
    heading: 'Skiskole – priser', season: `Sæsonen ${SKI_SCHOOL_SEASON}`,
    privateHeading: 'Privattimer (ski og snowboard)', duration: 'Tid', onePerson: '1 person', extraPerson: 'Pr. ekstra person',
    minutes: (m) => (m < 120 ? `${m} min` : hours(m / 60, 'time', 'timer')),
    miniHeading: 'Miniskiskole (ski)', miniText: 'Børn 3–5 år, privat lektion 30 min (ét barn)',
    familyHeading: 'Familiepakke 3 timer (ski og snowboard)',
    familyText: '1–3 voksne eller 1–4 børn, sammen eller hver for sig, på ski eller snowboard i 3 timer. Samlet pris for alle.',
    note: 'Alle priser er ekskl. udstyr og evt. liftkort.',
    booking: 'Skiskole skal bookes mindst tre dage før den ønskede dato.',
  },
  sv: {
    heading: 'Skidskola – priser', season: `Säsongen ${SKI_SCHOOL_SEASON}`,
    privateHeading: 'Privatlektioner (skidor och snowboard)', duration: 'Tid', onePerson: '1 person', extraPerson: 'Per extra person',
    minutes: (m) => (m < 120 ? `${m} min` : hours(m / 60, 'timme', 'timmar')),
    miniHeading: 'Miniskidskola (skidor)', miniText: 'Barn 3–5 år, privatlektion 30 min (ett barn)',
    familyHeading: 'Familjepaket 3 timmar (skidor och snowboard)',
    familyText: '1–3 vuxna eller 1–4 barn, tillsammans eller var för sig, på skidor eller snowboard i 3 timmar. Totalpris för alla.',
    note: 'Alla priser exkl. utrustning och ev. liftkort.',
    booking: 'Skidskola måste bokas minst tre dagar före önskat datum.',
  },
};
