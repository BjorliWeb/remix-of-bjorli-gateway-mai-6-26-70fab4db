/** Public planning facts, shared across every locale and both rendering paths.
 * Sources checked 2026-12-28; historical records are aggregated (no personal data). */
import type { Locale } from '../../i18n/locales/types';
import { localizeHref } from '../../i18n/localizeHref';
import { slugify } from '../slug';

export const CHECKED = '2026-12-28';
export const SOURCES = {
  entur: 'https://entur.no/',
  sj: 'https://www.sj.no/en/ski-slopes/',
  schedules: 'https://www.sj.no/en/train-schedules/',
  rauma: 'https://www.sj.no/wp-content/uploads/2026/10/rauma-line.pdf',
  dovre: 'https://www.sj.no/wp-content/uploads/2026/10/dovre-line-1.pdf',
  station: 'https://www.banenor.no/reise-og-trafikk/stasjoner/-B-/Bjorli/',
  walking: 'https://www.google.com/maps/dir/?api=1&origin=62.25842%2C8.20153&destination=Bjorlivegen%2084%2C%202669%20Bjorli&travelmode=walking',
  ntb2023: 'https://radioh.no/bjorli-skisenter-forste-i-landet-som-apner/',
  association: 'https://kommunikasjon.ntb.no/pressemelding/19156998/stor-apningshelg-i-alpinanleggene-16-anlegg-starter-sesongen?lang=no&publisherId=17855155',
  snow: 'https://www.visitnorway.com/things-to-do/outdoor-activities/skiing/alpine-skiing/snow/',
  season2024: 'https://nett.no/nyheter/elendig-vinter-for-skisentra',
  passes: 'https://fnugg.no/bjorli/',
  shop: 'https://bjorli.skiperformance.com/',
  rental: 'https://www.intersportbjorli.no/skiutleie',
  fjord: 'https://www.visitnorway.com/places-to-go/fjord-norway/northwest/andalsnes/',
  gondola: 'https://www.romsdalen.no/articles/romsdalsgondolen',
  roads: 'https://www.vegvesen.no/trafikk/',
  trollstigen: 'https://www.romsdalen.no/articles/trollstigen-norways-spectacular-mountain-road',
} as const;

export const TRAIN_EXAMPLES = [
  { origin:'Oslo S', departure:'08:02', connection:'11:58 / 12:05', arrival:'12:44', day:'daily' },
  { origin:'Trondheim S', departure:'09:11', connection:'11:54 / 12:05', arrival:'12:44', day:'exceptSaturday' },
  { origin:'Åndalsnes', departure:'09:24', connection:null, arrival:'10:09', day:'weekend' },
] as const;
export const WEEKEND_FJORD_TRAIN = { out:'12:44–13:27', back:'16:29–17:14' } as const;

export const SEASON_HISTORY = [
  { season:'2020/21', first:'2020-11-25', last:'2021-04-26', days:147, basis:'archive' },
  { season:'2021/22', first:'2021-12-03', last:'2022-04-30', days:147, basis:'records' },
  { season:'2022/23', first:'2022-12-02', last:'2023-04-30', days:135, basis:'excluded' },
  { season:'2023/24', first:'2023-11-02', last:'2024-04-14', days:164, basis:'ntb2023' },
  { season:'2024/25', first:'2024-11-25', last:'2025-04-21', days:134, basis:'season2024' },
  { season:'2025/26', first:'2025-11-27', last:'2026-04-19', days:134, basis:'records' },
  { season:'2026/27', first:'2026-11-21', last:'2026-12-27', days:35, basis:'ongoing' },
] as const;

export const FAMILY_EXAMPLE = {
  stayStart:'2027-01-15', stayEnd:'2027-01-17', nights:2, skiDays:2,
  adults:2, juniors:2, juniorMin:7, juniorMax:17, adultPass:1190, juniorPass:890,
  keycard:80,
} as const;
export const PASS_TOTAL = FAMILY_EXAMPLE.adults * FAMILY_EXAMPLE.adultPass + FAMILY_EXAMPLE.juniors * FAMILY_EXAMPLE.juniorPass;
export const familySubtotal = (newCards: number, rental: number, meals: number, travel: number, other: number) =>
  PASS_TOTAL + Math.min(4, Math.max(0, Math.floor(Number.isFinite(newCards) ? newCards : 0))) * FAMILY_EXAMPLE.keycard + [rental, meals, travel, other].reduce((a,n) => a + (Number.isFinite(n) ? Math.max(0,n) : 0),0);

export const FJORD_ARTICLES = {
  no: {
    title:'Ski og fjord i samme ferie',
    intro:'To skidager på Bjorli og en tur til Romsdalsfjorden: slik kan du kombinere fjell og fjord på tre eller fire dager.',
    category:'Reise',
    body:'## Dag 1: Reis til Bjorli\n\nTa Raumabanen til Bjorli via Dombås, eller kjør E136. Velg [overnatting](/overnatting/) nær bakken, avklar [skiutleie](/skiutleie/) og kjøp [heiskort](/heiskort/) for de dagene du skal stå på ski. Sjekk [reisen hit](/reisen-hit/) for konkrete togforbindelser.\n\n## Dag 2 og 3: Ski på Bjorli\n\nTo dager i alpinbakkene gir tid til både nybegynnerområdet og lengre turer når flere heiser er i drift. Sjekk [åpningstidene](/apningstider/) og [vær, snø og webkamera](/vaer-og-webkamera/) før avreise. Bytt gjerne én skiøkt med langrenn.\n\n## Dag 4: Fra fjell til fjord i Åndalsnes\n\nTa Raumabanen ned Romsdalen forbi Trollveggen til Åndalsnes ved Romsdalsfjorden. Togstasjonen ligger i sentrum, med fjorden i gangavstand. Gå langs havna når forholdene tillater det, og undersøk [Romsdalsgondolen](/romsdalsgondolen/) hvis den er åpen. Reis tilbake til Bjorli, eller fortsett reisen fra Åndalsnes.\n\nHar dere bare tre dager, legg fjordturen på hjemreisedagen eller velg et halvdagsbesøk. Sjekk tog både ut og hjem på Entur før dere bruker planen. Bil er et alternativ via E136; sjekk vinterføre og stengte veier. Trollstigen er normalt vinterstengt. Ikke planlegg sommerens fjellturer som en vinteraktivitet.',
  },
  en: {
    title:'Ski and fjord in one holiday',
    intro:'Two ski days in Bjorli and a trip to Romsdalsfjord: plan a three- or four-day winter break combining mountains and fjord.',
    category:'Travel',
    body:'## Day 1: Arrive in Bjorli\n\nTake the Rauma Line via Dombås or drive the E136. Choose [accommodation](/overnatting/) near the slopes, arrange [ski hire](/skiutleie/) and buy [lift passes](/heiskort/) for your ski days. See [getting here](/reisen-hit/) for sample train connections.\n\n## Days 2 and 3: Ski in Bjorli\n\nTwo days on the alpine slopes leave time for the beginner area and longer runs when more lifts are operating. Check [opening hours](/apningstider/) and [weather, snow and webcams](/vaer-og-webkamera/) before travel. You can also swap a ski session for cross-country skiing.\n\n## Day 4: From mountain to fjord in Åndalsnes\n\nTake the Rauma Line down Romsdalen past Trollveggen to Åndalsnes on Romsdalsfjord. The station is in the town centre, a short walk from the waterfront. Explore the harbour if conditions permit, and check [Romsdalsgondolen](/romsdalsgondolen/) if the gondola is operating. Return to Bjorli or continue your journey from Åndalsnes.\n\nFor three days, put the fjord visit on your departure day or choose a half-day trip. Check both outward and return trains on Entur before relying on the itinerary. Driving via the E136 is an alternative; check road conditions and closures. Trollstigen is normally closed in winter. Summer mountain hikes are not winter activities.',
  },
  de: {
    title:'Ski und Fjord in einem Urlaub',
    intro:'Zwei Skitage in Bjorli und ein Ausflug zum Romsdalsfjord: ein Winterurlaub für drei oder vier Tage zwischen Bergen und Fjord.',
    category:'Reise',
    body:'## Tag 1: Anreise nach Bjorli\n\nMit der Raumabahn über Dombås oder mit dem Auto über die E136. Wählen Sie eine [Unterkunft](/overnatting/) in Pistennähe, organisieren Sie den [Skiverleih](/skiutleie/) und kaufen Sie [Skipässe](/heiskort/) für Ihre Skitage. Unter [Anreise](/reisen-hit/) finden Sie Beispiele für Zugverbindungen.\n\n## Tag 2 und 3: Skifahren in Bjorli\n\nZwei Tage auf den Pisten bieten Zeit für den Anfängerbereich und längere Abfahrten, sofern weitere Lifte in Betrieb sind. Prüfen Sie [Öffnungszeiten](/apningstider/) sowie [Wetter, Schnee und Webcams](/vaer-og-webkamera/). Eine Alternative ist Langlauf.\n\n## Tag 4: Von den Bergen zum Fjord in Åndalsnes\n\nDie Raumabahn fährt durch Romsdalen an der Trollveggen vorbei nach Åndalsnes am Romsdalsfjord. Der Bahnhof liegt im Zentrum, nahe am Wasser. Bei geeigneten Bedingungen können Sie am Hafen spazieren und die [Romsdalsgondolen](/romsdalsgondolen/) besuchen, sofern sie geöffnet ist. Danach zurück nach Bjorli oder Weiterreise ab Åndalsnes.\n\nBei drei Tagen legen Sie den Fjordbesuch auf den Abreisetag oder wählen einen Halbtagesausflug. Prüfen Sie Hin- und Rückfahrt bei Entur. Mit dem Auto führt die E136 durch das Tal; beachten Sie winterliche Straßenverhältnisse und Sperrungen. Der Trollstigen ist im Winter normalerweise geschlossen. Sommerwanderungen in den Bergen sind keine Winteraktivitäten.',
  },
  nl: {
    title:'Skiën en fjorden in één vakantie',
    intro:'Twee skidagen in Bjorli en een uitstap naar de Romsdalsfjord: drie of vier dagen wintervakantie tussen bergen en fjord.',
    category:'Reizen',
    body:'## Dag 1: Aankomst in Bjorli\n\nNeem de Raumabaan via Dombås of rijd over de E136. Kies [accommodatie](/overnatting/) dicht bij de piste, regel [skiverhuur](/skiutleie/) en koop [skipassen](/heiskort/) voor je skidagen. Bekijk [de reis naar Bjorli](/reisen-hit/) voor voorbeelden van treinverbindingen.\n\n## Dag 2 en 3: Skiën in Bjorli\n\nTwee dagen op de pistes geven tijd voor het beginnersgebied en langere afdalingen wanneer meer liften in bedrijf zijn. Bekijk [openingstijden](/apningstider/) en [weer, sneeuw en webcams](/vaer-og-webkamera/) vóór je vertrek. Je kunt ook een skisessie vervangen door langlaufen.\n\n## Dag 4: Van berg naar fjord in Åndalsnes\n\nNeem de Raumabaan door Romsdalen, langs Trollveggen, naar Åndalsnes aan de Romsdalsfjord. Het station ligt in het centrum, vlak bij het water. Wandel bij geschikte omstandigheden langs de haven en bezoek [Romsdalsgondolen](/romsdalsgondolen/) als de gondel open is. Reis terug naar Bjorli of verder vanuit Åndalsnes.\n\nBij drie dagen kun je de fjord op de vertrekdag bezoeken of een halve dag op pad gaan. Controleer heen- én terugreis bij Entur. Met de auto is de E136 een alternatief; controleer de weers- en wegomstandigheden en afsluitingen. Trollstigen is normaal in de winter gesloten. Zomerse bergwandelingen zijn geen winteractiviteit.',
  },
  da: {
    title:'Ski og fjord på samme ferie',
    intro:'To skidage på Bjorli og en tur til Romsdalsfjorden: sådan kombinerer du fjeld og fjord på tre eller fire vinterdage.',
    category:'Rejse',
    body:'## Dag 1: Rejs til Bjorli\n\nTag Raumabanen via Dombås eller kør ad E136. Vælg [overnatning](/overnatting/) tæt på pisterne, aftal [skileje](/skiutleie/) og køb [liftkort](/heiskort/) til skidagene. Se [rejsen hertil](/reisen-hit/) for eksempler på togforbindelser.\n\n## Dag 2 og 3: Stå på ski på Bjorli\n\nTo dage på pisterne giver tid til begynderområdet og længere nedfarter, når flere lifter er i drift. Tjek [åbningstider](/apningstider/) og [vejr, sne og webcams](/vaer-og-webkamera/) inden afrejse. Langrend er også en mulighed.\n\n## Dag 4: Fra fjeld til fjord i Åndalsnes\n\nTag Raumabanen ned gennem Romsdalen forbi Trollveggen til Åndalsnes ved Romsdalsfjorden. Stationen ligger i centrum, tæt ved vandet. Gå en tur langs havnen, hvis forholdene er gode, og undersøg [Romsdalsgondolen](/romsdalsgondolen/), hvis den er åben. Rejs tilbage til Bjorli eller videre fra Åndalsnes.\n\nPå tre dage kan I besøge fjorden på hjemrejsedagen eller vælge en halvdagstur. Tjek begge togretninger hos Entur. Bil ad E136 er et alternativ; tjek vinterføre og vejspærringer. Trollstigen er normalt vinterlukket. Sommerens fjeldvandringer er ikke vinteraktiviteter.',
  },
  sv: {
    title:'Skidåkning och fjord på samma semester',
    intro:'Två skiddagar på Bjorli och en tur till Romsdalsfjorden: kombinera fjäll och fjord på tre eller fyra vinterdagar.',
    category:'Resa',
    body:'## Dag 1: Res till Bjorli\n\nTa Raumabanen via Dombås eller kör E136. Välj [boende](/overnatting/) nära backen, ordna [skiduthyrning](/skiutleie/) och köp [liftkort](/heiskort/) för skiddagarna. Se [resan hit](/reisen-hit/) för exempel på tågförbindelser.\n\n## Dag 2 och 3: Åk skidor på Bjorli\n\nTvå dagar i backarna ger tid för nybörjarområdet och längre åk när fler liftar är i drift. Kontrollera [öppettider](/apningstider/) och [väder, snö och webbkameror](/vaer-og-webkamera/) före resan. Längdskidåkning är ett alternativ.\n\n## Dag 4: Från fjäll till fjord i Åndalsnes\n\nTa Raumabanen genom Romsdalen förbi Trollveggen till Åndalsnes vid Romsdalsfjorden. Stationen ligger i centrum, nära vattnet. Promenera längs hamnen om förhållandena tillåter och undersök [Romsdalsgondolen](/romsdalsgondolen/) om gondolen är öppen. Återvänd till Bjorli eller res vidare från Åndalsnes.\n\nPå tre dagar kan ni besöka fjorden på hemresedagen eller göra en halvdagsutflykt. Kontrollera båda tågresorna hos Entur. Bil via E136 är ett alternativ; kontrollera vinterväglag och vägavstängningar. Trollstigen är normalt vinterstängd. Sommarens fjällvandringar är inte vinteraktiviteter.',
  },
} satisfies Record<Locale, { title:string; intro:string; category:string; body:string }>;
export const fjordPath = (locale: Locale) => localizeHref('/tips/' + slugify(FJORD_ARTICLES[locale].title), locale);
export const localeFormats:Record<Locale,string> = { no:'nb-NO', en:'en-GB', de:'de-DE', nl:'nl-NL', da:'da-DK', sv:'sv-SE' };
export const formatPlanningDate = (date: string, locale: Locale) => new Intl.DateTimeFormat(localeFormats[locale], {dateStyle:'medium',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
export const formatPlanningNok = (n: number, locale: Locale) => new Intl.NumberFormat(localeFormats[locale], {maximumFractionDigits:0}).format(n) + ' NOK';
