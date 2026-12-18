/**
 * Per-route SEO metadata registry — invisible SEO layer.
 *
 * Provides localized seoTitle + seoDescription for every canonical route,
 * in all six supported languages. Consumed by `SEOHead` to override the
 * generic locale defaults whenever the user is on a known static page.
 *
 * Rules:
 *   - "Bjorli" appears prominently and naturally in every entry.
 *   - International languages (en/de/nl/da/sv) include "Norway" / localized
 *     equivalent where natural.
 *   - Language is careful: "often among the first to open", "snow-sure",
 *     "easy to reach", "a good base for". No overclaims, no fake ratings,
 *     no invented prices or hours.
 *   - Descriptions are written for humans first, not keyword-stuffed.
 *
 * When `resolveSeoForRoute` returns a CMS entry (news / tip / event /
 * activity detail), that takes precedence over this registry. This file
 * covers the static destination pages.
 */
import type { CanonicalRoute } from '@/i18n/routes';
import type { Locale } from '@/i18n/locales/types';
import {
  SUBPAGE_SLUGS,
  SUBPAGES,
} from '@/lib/cms/subpageData';
import type { Language } from '@/lib/cms/types';
import {
  SKI_HOLIDAY_NORWAY_SEO,
  SKI_HOLIDAY_NORWAY_SLUG,
} from '@/lib/seo/skiHolidayNorwaySeo';

export interface RouteSeoEntry {
  title: string;
  description: string;
}

type RouteSeoMap = Partial<Record<CanonicalRoute, Record<Locale, RouteSeoEntry>>>;

/**
 * Derive SEO metadata for CMS sub-pages from the shared Node-safe data module.
 * This keeps `routeSeo.ts`, `SEOHead.tsx` and the prerender script aligned
 * with the same source of truth used by `resolveSeoForRoute`.
 */
const buildSubpageRouteSeo = (): RouteSeoMap => {
  const map: RouteSeoMap = {};
  for (const slug of SUBPAGE_SLUGS) {
    const entries: Partial<Record<Locale, RouteSeoEntry>> = {};
    for (const lang of Object.keys(SUBPAGES) as Language[]) {
      const page = SUBPAGES[lang][slug];
      if (page) {
        entries[lang as Locale] = {
          title: page.seoTitle,
          description: page.seoDescription,
        };
      }
    }
    map[slug as CanonicalRoute] = entries as Record<Locale, RouteSeoEntry>;
  }
  return map;
};

export const ROUTE_SEO: RouteSeoMap = {
  ...buildSubpageRouteSeo(),

  home: {
    no: {
      // Winter-first while DEFAULT_SEASON === 'winter' (src/lib/season.ts).
      // Summer-leaning copy is kept in git history for the spring switch.
      title: 'Bjorli – snøsikkert skisenter og fjellferie hele året',
      description:
        'Bjorli ligger øverst i Gudbrandsdalen, ved grensen til Romsdalen. Se alpint, langrenn, heiskort, åpningstider, vær og webkamera, overnatting og arrangementer.',
    },
    en: {
      title: 'Bjorli | Family Ski Holidays in Norway',
      description:
        'Plan your holiday in Bjorli, Norway. Explore skiing, cross-country trails, cosy cabins and mountain activities, with practical information for your stay.',
    },
    de: {
      title: 'Bjorli – schneesicheres Skigebiet, Bergurlaub ganzjährig',
      description:
        'Bjorli liegt im oberen Gudbrandsdalen, direkt an der Grenze zum Romsdalen. Alpinski, Langlauf, Skipässe, Öffnungszeiten, Wetter, Webcams und Unterkünfte.',
    },
    nl: {
      title: 'Bjorli – sneeuwzeker skigebied en bergvakantie het hele jaar',
      description:
        'Bjorli ligt boven in Gudbrandsdalen, direct aan de grens met Romsdalen. Alpineskiën, langlaufen, skipassen, openingstijden, weer, webcams en overnachten.',
    },
    da: {
      title: 'Bjorli – snesikkert skisted og fjeldferie hele året',
      description:
        'Bjorli ligger øverst i Gudbrandsdalen, ved grænsen til Romsdalen. Se alpint, langrend, liftkort, åbningstider, vejr og webcam, overnatning og arrangementer.',
    },
    sv: {
      title: 'Bjorli – snösäker skidanläggning och fjällsemester året om',
      description:
        'Bjorli ligger högst upp i Gudbrandsdalen, vid gränsen till Romsdalen. Alpint, längdåkning, liftkort, öppettider, väder och webbkamera, boende och evenemang.',
    },
  },



  sommer: {
    no: { title: 'Sommer på Bjorli – fotturer, sykling og fiske', description: 'Opplev sommeren på Bjorli med fotturer, sykling, fiske og familieaktiviteter. Finn turforslag, overnatting og utflukter i Gudbrandsdalen og Romsdalen.' },
    en: { title: 'Summer in Bjorli, Norway | Hiking, cycling and fishing', description: 'Spend the summer in Bjorli with hiking, cycling, fishing and family days out. Find route ideas, places to stay and trips into Gudbrandsdalen and Romsdalen.' },
    de: { title: 'Sommer in Bjorli – Wandern, Radfahren und Angeln', description: 'Erleben Sie den Sommer in Bjorli mit Wandern, Radfahren, Angeln und Familienaktivitäten. Tourenideen, Unterkünfte und Ausflüge in Gudbrandsdalen und Romsdalen.' },
    nl: { title: 'Zomer in Bjorli – wandelen, fietsen en vissen', description: 'Beleef de zomer in Bjorli met wandelen, fietsen, vissen en gezinsactiviteiten. Routetips, overnachtingen en uitstapjes in Gudbrandsdalen en Romsdalen.' },
    da: { title: 'Sommer på Bjorli – vandreture, cykling og fiskeri', description: 'Oplev sommeren på Bjorli med vandreture, cykling, fiskeri og familieaktiviteter. Find turforslag, overnatning og udflugter i Gudbrandsdalen og Romsdalen.' },
    sv: { title: 'Sommar på Bjorli – vandring, cykling och fiske', description: 'Upplev sommaren på Bjorli med vandring, cykling, fiske och familjeaktiviteter. Hitta turförslag, boende och utflykter i Gudbrandsdalen och Romsdalen.' },
  },

  skisenter: {
    no: { title: 'Bjorli Skisenter – alpint, heiskort og skiskole', description: 'Snøsikkert alpinanlegg øverst i Gudbrandsdalen, ved grensen til Romsdalen. Se bakker, barneområde, skiskole, skiutleie, åpningstider og heiskort.' },
    en: { title: 'Bjorli Ski Resort | Skiing in Norway', description: 'A family-friendly ski resort at the top of Gudbrandsdalen, where children aged 0 to 6 ski free. See the slopes, ski school, ski hire, opening times and lift passes.' },
    de: { title: 'Bjorli Skisenter – Alpinski, Skipässe und Skischule', description: 'Schneesicheres Skigebiet im oberen Gudbrandsdalen, an der Grenze zum Romsdalen. Pisten, Kinderland, Skischule, Verleih, Öffnungszeiten und Skipässe.' },
    nl: { title: 'Bjorli Skisenter – alpineskiën, skipassen en skischool', description: 'Sneeuwzeker skigebied boven in Gudbrandsdalen, aan de grens met Romsdalen. Pistes, kinderland, skischool, verhuur, openingstijden en skipassen.' },
    da: { title: 'Bjorli Skisenter – alpint, liftkort og skiskole', description: 'Snesikkert alpinanlæg øverst i Gudbrandsdalen, ved grænsen til Romsdalen. Se pister, børneområde, skiskole, skiudlejning, åbningstider og liftkort.' },
    sv: { title: 'Bjorli Skisenter – alpint, liftkort och skidskola', description: 'Snösäker skidanläggning högst upp i Gudbrandsdalen, vid gränsen till Romsdalen. Backar, barnområde, skidskola, uthyrning, öppettider och liftkort.' },
  },


  apningstider: {
    no: { title: 'Åpningstider – Bjorli', description: 'Åpningstider for Bjorli Skisenter, heiser, restaurant og butikker. Se siste oppdaterte informasjon på bjorli.no.' },
    en: { title: 'Opening times | Bjorli, Norway', description: 'Opening times for Bjorli Ski Resort, the lifts, restaurant and shops. Check the latest information before you travel.' },
    de: { title: 'Öffnungszeiten – Bjorli, Norwegen', description: 'Öffnungszeiten für das Bjorli Skisenter, Lifte, Restaurant und Geschäfte. Aktuelle Informationen auf bjorli.no.' },
    nl: { title: 'Openingstijden – Bjorli, Noorwegen', description: 'Openingstijden voor Bjorli Skisenter, liften, restaurant en winkels. Bekijk de laatste informatie op bjorli.no.' },
    da: { title: 'Åbningstider – Bjorli, Norge', description: 'Åbningstider for Bjorli Skisenter, lifte, restaurant og butikker. Se den nyeste information på bjorli.no.' },
    sv: { title: 'Öppettider – Bjorli, Norge', description: 'Öppettider för Bjorli Skisenter, liftar, restaurang och butiker. Se senaste informationen på bjorli.no.' },
  },

  'vaer-og-webkamera': {
    no: { title: 'Vær og webkamera – Bjorli', description: 'Se vær, snøforhold og live webkameraer fra Bjorli Skisenter og destinasjonen.' },
    en: { title: 'Weather & webcams | Bjorli, Norway', description: 'Check the weather forecast, snow depth, lift status and webcams in Bjorli before you head out, and see the piste map for Bjorli Ski Resort.' },
    de: { title: 'Wetter und Webcams – Bjorli, Norwegen', description: 'Wetter, Schneebedingungen und Live-Webcams aus dem Bjorli Skisenter und der Region.' },
    nl: { title: 'Weer en webcams – Bjorli, Noorwegen', description: 'Bekijk weer, sneeuwcondities en live webcams van Bjorli Skisenter en de bestemming.' },
    da: { title: 'Vejr og webcams – Bjorli, Norge', description: 'Se vejr, sneforhold og live webcams fra Bjorli Skisenter og destinationen.' },
    sv: { title: 'Väder och webbkameror – Bjorli, Norge', description: 'Se väder, snöförhållanden och live-webbkameror från Bjorli Skisenter och destinationen.' },
  },

  livecams: {
    no: { title: 'Livecams – Bjorli', description: 'Følg været og forholdene live fra Bjorli via webkameraer.' },
    en: { title: 'Webcams | Bjorli, Norway', description: 'Check the weather and conditions in Bjorli on the webcams.' },
    de: { title: 'Live-Webcams – Bjorli, Norwegen', description: 'Verfolgen Sie Wetter und Bedingungen in Bjorli live über Webcams.' },
    nl: { title: 'Live webcams – Bjorli, Noorwegen', description: 'Bekijk weer en condities live in Bjorli via webcams.' },
    da: { title: 'Live webcams – Bjorli, Norge', description: 'Følg vejret og forholdene live fra Bjorli via webcams.' },
    sv: { title: 'Live webbkameror – Bjorli, Norge', description: 'Följ vädret och förhållandena live från Bjorli via webbkameror.' },
  },

  overnatting: {
    no: { title: 'Overnatting på Bjorli – hytter, leiligheter og hotell', description: 'Finn overnatting på Bjorli nær skisenteret, langrennsløyper og fjell. Velg mellom hytter, leiligheter, hotell og camping for sommer- og vinterferie.' },
    en: { title: 'Where to Stay in Bjorli | Cabins & Apartments', description: 'Find somewhere to stay in Bjorli, from cabins and apartments to hotels and camping, near the ski resort, the cross-country ski trails and the mountains.' },
    de: { title: 'Unterkunft in Bjorli – Hütten, Apartments und Hotels', description: 'Finden Sie eine Unterkunft in Bjorli, nahe Skizentrum, Langlaufloipen und Bergen. Hütten, Ferienwohnungen, Hotels und Camping für Sommer und Winter.' },
    nl: { title: 'Overnachten in Bjorli – hutten, appartementen en hotels', description: 'Vind een plek om te slapen in Bjorli, dicht bij het skicentrum, de langlaufloipes en de bergen. Hutten, appartementen, hotels en camping, zomer en winter.' },
    da: { title: 'Overnatning på Bjorli – hytter, lejligheder og hotel', description: 'Find overnatning på Bjorli nær skicentret, langrendsspor og fjeld. Vælg mellem hytter, lejligheder, hotel og camping til sommer- og vinterferie.' },
    sv: { title: 'Boende på Bjorli – stugor, lägenheter och hotell', description: 'Hitta boende på Bjorli nära skidanläggningen, längdspåren och fjället. Välj mellan stugor, lägenheter, hotell och camping för sommar och vinter.' },
  },

  aktiviteter: {
    no: { title: 'Aktiviteter på Bjorli og i Lesja – hele året', description: 'Finn aktiviteter på Bjorli og i Lesja året rundt: alpint, langrenn, fotturer, sykling, fiske, gårdsbesøk og familievennlige utflukter i fjellet.' },
    en: { title: 'Things to do in Bjorli | Hiking, fishing and day trips', description: 'Things to do in and around Bjorli: hiking, cycling, fishing, farm visits and family days out, plus day trips on the Golden Train and Romsdalsgondolen.' },
    de: { title: 'Aktivitäten in Bjorli und Lesja – das ganze Jahr', description: 'Aktivitäten in Bjorli und Lesja rund ums Jahr: Alpinski, Langlauf, Wandern, Radfahren, Angeln, Hofbesuche und familienfreundliche Ausflüge in den Bergen.' },
    nl: { title: 'Activiteiten in Bjorli en Lesja – het hele jaar', description: 'Vind activiteiten in Bjorli en Lesja het hele jaar door: alpineskiën, langlaufen, wandelen, fietsen, vissen, boerderijbezoek en gezinsuitstapjes in de bergen.' },
    da: { title: 'Aktiviteter på Bjorli og i Lesja – hele året', description: 'Find aktiviteter på Bjorli og i Lesja året rundt: alpint, langrend, vandreture, cykling, fiskeri, gårdsbesøg og familievenlige udflugter i fjeldet.' },
    sv: { title: 'Aktiviteter på Bjorli och i Lesja – hela året', description: 'Hitta aktiviteter på Bjorli och i Lesja året runt: alpint, längdåkning, vandring, cykling, fiske, gårdsbesök och familjevänliga utflykter i fjället.' },
  },

  arrangementer: {
    no: { title: 'Arrangementer på Bjorli', description: 'Arrangementer, konkurranser og opplevelser på Bjorli gjennom året.' },
    en: { title: 'What’s on in Bjorli, Norway | Events', description: 'See what’s on in Bjorli and the surrounding area, from markets and races to family events. Check the date, place and details for each event before you go.' },
    de: { title: 'Veranstaltungen in Bjorli, Norwegen', description: 'Veranstaltungen, Rennen und Erlebnisse in Bjorli das ganze Jahr über.' },
    nl: { title: 'Evenementen in Bjorli, Noorwegen', description: 'Evenementen, wedstrijden en belevenissen in Bjorli het hele jaar door.' },
    da: { title: 'Arrangementer på Bjorli', description: 'Arrangementer, konkurrencer og oplevelser på Bjorli året rundt.' },
    sv: { title: 'Evenemang på Bjorli', description: 'Evenemang, tävlingar och upplevelser på Bjorli hela året.' },
  },

  tips: {
    no: { title: 'Tips og inspirasjon – Bjorli', description: 'Tips og inspirasjon for ferien på Bjorli – ski, langrenn, fotturer, familieaktiviteter og toget langs Raumabanen.' },
    en: { title: 'Ideas and inspiration | Bjorli, Norway', description: 'Ideas for your holiday in Bjorli: skiing, cross-country skiing, hiking, family days out and the Rauma Line.' },
    de: { title: 'Tipps und Inspiration – Bjorli, Norwegen', description: 'Tipps und Inspiration für Ihren Urlaub in Bjorli – Ski, Langlauf, Wandern, Familienaktivitäten und die Raumabahn.' },
    nl: { title: 'Tips en inspiratie – Bjorli, Noorwegen', description: 'Tips en inspiratie voor je vakantie in Bjorli – skiën, langlaufen, wandelen, familieactiviteiten en de Raumabanen.' },
    da: { title: 'Tips og inspiration – Bjorli', description: 'Tips og inspiration til ferien på Bjorli – ski, langrend, vandring, familie og toget på Raumabanen.' },
    sv: { title: 'Tips och inspiration – Bjorli', description: 'Tips och inspiration för semestern på Bjorli – skidåkning, längd, vandring, familj och tåget på Raumabanen.' },
  },

  nyheter: {
    no: { title: 'Nyheter – Bjorli', description: 'Nyheter, driftsmeldinger og oppdateringer fra Bjorli og Bjorli Skisenter.' },
    en: { title: 'News from Bjorli, Norway', description: 'News and updates from Bjorli and Bjorli Ski Resort: season news, offers and what’s new in the village and the mountains around it.' },
    de: { title: 'Neuigkeiten – Bjorli, Norwegen', description: 'Aktuelles und Betriebsmeldungen aus Bjorli und dem Bjorli Skisenter.' },
    nl: { title: 'Nieuws – Bjorli, Noorwegen', description: 'Nieuws en updates van Bjorli en Bjorli Skisenter.' },
    da: { title: 'Nyheder – Bjorli', description: 'Nyheder og driftsmeldinger fra Bjorli og Bjorli Skisenter.' },
    sv: { title: 'Nyheter – Bjorli', description: 'Nyheter och driftmeddelanden från Bjorli och Bjorli Skisenter.' },
  },

  'mat-og-drikke': {
    no: { title: 'Bjorli Fjellkafe – pizza i skisenteret | Mat og drikke på Bjorli', description: 'Hjemmelaget napolitansk-inspirert pizza på Bjorli Fjellkafe fredag–søndag fra kl. 12. Take-away på 418 87 607, selskap og catering. Se også flere spisesteder.' },
    en: { title: 'Bjorli Fjellkafe – pizza at the ski resort | Food & drink in Bjorli', description: 'Homemade Neapolitan-inspired pizza at Bjorli Fjellkafe, Friday–Sunday from 12:00. Takeaway on +47 418 87 607, private parties and catering. More places to eat.' },
    de: { title: 'Bjorli Fjellkafe – Pizza im Skigebiet | Essen und Trinken in Bjorli', description: 'Hausgemachte Pizza nach neapolitanischer Art in der Bjorli Fjellkafe, Fr.–So. ab 12 Uhr. Zum Mitnehmen: +47 418 87 607. Feiern, Catering und weitere Lokale.' },
    nl: { title: 'Bjorli Fjellkafe – pizza in het skigebied | Eten en drinken in Bjorli', description: 'Huisgemaakte pizza in Napolitaanse stijl bij Bjorli Fjellkafe, vr–zo vanaf 12.00 uur. Afhalen: +47 418 87 607. Feesten, catering en meer eetgelegenheden.' },
    da: { title: 'Bjorli Fjellkafe – pizza i skicentret | Mad og drikke på Bjorli', description: 'Hjemmelavet pizza i napolitansk stil på Bjorli Fjellkafe fredag–søndag fra kl. 12. Takeaway på +47 418 87 607, selskaber og catering. Se flere spisesteder.' },
    sv: { title: 'Bjorli Fjellkafe – pizza i skidbacken | Mat och dryck på Bjorli', description: 'Hemlagad pizza i napolitansk stil på Bjorli Fjellkafe fredag–söndag från kl. 12. Avhämtning på +47 418 87 607, fest och catering. Se fler matställen.' },
  },

  fjellkafe: {
    no: { title: 'Bjorli Fjellkafe og Loungen – åpningstider og pizza', description: 'Bjorli Fjellkafe og Loungen i Bjorli Skisenter: åpningstider, hjemmelaget napolitansk-inspirert pizza, selskap og catering. Take-away på 418 87 607.' },
    en: { title: 'Bjorli Fjellkafe and Loungen – opening hours and pizza', description: 'Bjorli Fjellkafe and Loungen at Bjorli Ski Resort: opening hours, homemade Neapolitan-inspired pizza, private parties and catering. Takeaway on +47 418 87 607.' },
    de: { title: 'Bjorli Fjellkafe und Loungen – Öffnungszeiten und Pizza', description: 'Bjorli Fjellkafe und Loungen im Bjorli Skisenter: Öffnungszeiten, hausgemachte Pizza nach neapolitanischer Art, Feiern und Catering. Zum Mitnehmen: +47 418 87 607.' },
    nl: { title: 'Bjorli Fjellkafe en Loungen – openingstijden en pizza', description: 'Bjorli Fjellkafe en Loungen in Bjorli Skisenter: openingstijden, huisgemaakte pizza in Napolitaanse stijl, feesten en catering. Afhalen: +47 418 87 607.' },
    da: { title: 'Bjorli Fjellkafe og Loungen – åbningstider og pizza', description: 'Bjorli Fjellkafe og Loungen i Bjorli Skisenter: åbningstider, hjemmelavet pizza i napolitansk stil, selskaber og catering. Takeaway på +47 418 87 607.' },
    sv: { title: 'Bjorli Fjellkafe och Loungen – öppettider och pizza', description: 'Bjorli Fjellkafe och Loungen i Bjorli Skisenter: öppettider, hemlagad pizza i napolitansk stil, fest och catering. Avhämtning på +47 418 87 607.' },
  },

  skiskole: {
    no: { title: 'Enkelte clinics og drop-in-kurs på Bjorli', description: 'Bjorli Skisenter tilbyr enkelte clinics og drop-in-kurs gjennom sesongen. Ta kontakt på skisenter@bjorli.no for å høre om aktuelle kurs og muligheter.' },
    en: { title: 'Selected clinics and drop-in sessions in Bjorli', description: 'Bjorli Ski Resort offers selected clinics and drop-in sessions during the season. Email skisenter@bjorli.no to ask about current sessions and options.' },
    de: { title: 'Einzelne Clinics und Drop-in-Kurse in Bjorli', description: 'Bjorli Skisenter bietet im Laufe der Saison einzelne Clinics und Drop-in-Kurse an. Fragen Sie unter skisenter@bjorli.no nach aktuellen Kursen und Möglichkeiten.' },
    nl: { title: 'Enkele clinics en drop-in-cursussen in Bjorli', description: 'Bjorli Skisenter biedt enkele clinics en drop-in-cursussen tijdens het seizoen. Mail skisenter@bjorli.no voor de actuele mogelijkheden.' },
    da: { title: 'Enkelte clinics og drop-in-kurser på Bjorli', description: 'Bjorli Skisenter tilbyder enkelte clinics og drop-in-kurser i løbet af sæsonen. Kontakt skisenter@bjorli.no for at høre om aktuelle kurser og muligheder.' },
    sv: { title: 'Enstaka clinics och drop-in-kurser på Bjorli', description: 'Bjorli Skisenter erbjuder enstaka clinics och drop-in-kurser under säsongen. Kontakta skisenter@bjorli.no om aktuella kurser och möjligheter.' },
  },

  skiutleie: {
    no: { title: 'Skiutleie på Bjorli', description: 'Lei ski, snowboard og utstyr på Bjorli – moderne utstyr i alle størrelser, rett ved skisenteret.' },
    en: { title: 'Ski Hire in Bjorli | Skis & Snowboards', description: 'Hire skis, snowboards and ski equipment in Bjorli, right next to the ski resort. Sort out your equipment and get ready for your days on the slopes.' },
    de: { title: 'Skiverleih in Bjorli, Norwegen', description: 'Ski, Snowboard und Ausrüstung in Bjorli mieten – moderne Ausrüstung direkt am Skigebiet.' },
    nl: { title: 'Skiverhuur in Bjorli, Noorwegen', description: 'Huur ski’s, snowboards en uitrusting in Bjorli – moderne uitrusting direct naast het skigebied.' },
    da: { title: 'Skiudlejning på Bjorli', description: 'Lej ski, snowboard og udstyr på Bjorli – moderne udstyr lige ved skicentret.' },
    sv: { title: 'Skiduthyrning på Bjorli', description: 'Hyr skidor, snowboard och utrustning på Bjorli – modern utrustning intill skidcentret.' },
  },





  'reisen-hit': {
    no: { title: 'Reisen hit – slik kommer du til Bjorli', description: 'Bjorli er enkelt å nå med bil via E136 og med tog på Raumabanen, mellom Dombås og Åndalsnes.' },
    en: { title: 'Getting to Bjorli, Norway | Train, car and flights', description: 'Bjorli has its own station on the Rauma Line and sits on the E136 between Dombås and Åndalsnes. Plan your journey by train or car, or fly to Ålesund.' },
    de: { title: 'Anreise nach Bjorli – mit Auto oder Zug', description: 'Bjorli ist mit dem Auto über die E136 und mit dem Zug auf der Raumabahn zwischen Dombås und Åndalsnes leicht erreichbar.' },
    nl: { title: 'Reizen naar Bjorli – met auto of trein', description: 'Bjorli is makkelijk te bereiken met de auto via de E136 en met de trein op de Raumabanen, tussen Dombås en Åndalsnes.' },
    da: { title: 'Rejsen til Bjorli – bil eller tog', description: 'Bjorli er let at nå med bil ad E136 og med tog på Raumabanen, mellem Dombås og Åndalsnes.' },
    sv: { title: 'Resa till Bjorli – bil eller tåg', description: 'Bjorli är lätt att nå med bil på E136 och med tåg på Raumabanen, mellan Dombås och Åndalsnes.' },
  },

  'praktisk-info': {
    no: { title: 'Praktisk info – Bjorli', description: 'Praktisk informasjon for besøk på Bjorli – parkering, fasiliteter, kart og nyttige tips.' },
    en: { title: 'Practical information | Bjorli, Norway', description: 'Practical information for your visit to Bjorli: parking, facilities, maps and useful tips.' },
    de: { title: 'Praktische Informationen – Bjorli', description: 'Praktische Informationen für Ihren Besuch in Bjorli – Parken, Einrichtungen, Karten und Tipps.' },
    nl: { title: 'Praktische informatie – Bjorli', description: 'Praktische informatie voor je bezoek aan Bjorli – parkeren, voorzieningen, kaarten en tips.' },
    da: { title: 'Praktisk info – Bjorli', description: 'Praktisk information til besøg på Bjorli – parkering, faciliteter, kort og nyttige tips.' },
    sv: { title: 'Praktisk info – Bjorli', description: 'Praktisk information för ditt besök på Bjorli – parkering, faciliteter, kartor och tips.' },
  },

  kontakt: {
    no: { title: 'Kontakt – Destinasjon Bjorli', description: 'Kontakt Destinasjon Bjorli og Bjorli Skisenter. Adresse, telefon og e-post.' },
    en: { title: 'Contact | Destination Bjorli, Norway', description: 'Contact Destination Bjorli and Bjorli Ski Resort. Find the address, phone number and email, or send a message about your visit to Bjorli.' },
    de: { title: 'Kontakt zu Destination Bjorli – Adresse, Telefon, E-Mail', description: 'Kontakt zu Destination Bjorli und dem Bjorli Skisenter. Adresse, Telefon und E-Mail.' },
    nl: { title: 'Contact – Destination Bjorli', description: 'Contact met Destination Bjorli en Bjorli Skisenter. Adres, telefoon en e-mail.' },
    da: { title: 'Kontakt Destination Bjorli – adresse, telefon og e-mail', description: 'Kontakt Destination Bjorli og Bjorli Skisenter. Adresse, telefon og e-mail.' },
    sv: { title: 'Kontakta Destination Bjorli – adress, telefon och e-post', description: 'Kontakta Destination Bjorli och Bjorli Skisenter. Adress, telefon och e-post.' },
  },


};

// --- Added entries for pages without per-locale slug aliasing ------------
// Parkering and Personvern share a single slug across locales (see
// ROUTE_SLUGS). They still resolve through `seoForCanonicalPath` because
// the lookup is by canonical key, not by localized slug.
(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>).parkering = {
  no: { title: 'Parkering ved Bjorli Skisenter', description: 'Slik fungerer parkering og betaling på P1 og P2 ved Bjorli Skisenter — drevet av Parkly med skiltgjenkjenning.' },
  en: { title: 'Parking at Bjorli Ski Resort, Norway', description: 'How parking and payment work at the P1 and P2 car parks at Bjorli Ski Resort, run by Parkly with number-plate recognition.' },
  de: { title: 'Parken am Bjorli Skisenter, Norwegen', description: 'So funktionieren Parken und Bezahlen auf P1 und P2 am Bjorli Skisenter — betrieben von Parkly mit Kennzeichenerkennung.' },
  nl: { title: 'Parkeren bij Bjorli Skisenter, Noorwegen', description: 'Zo werken parkeren en betalen op P1 en P2 bij Bjorli Skisenter — verzorgd door Parkly met kentekenherkenning.' },
  da: { title: 'Parkering ved Bjorli Skisenter, Norge', description: 'Sådan fungerer parkering og betaling på P1 og P2 ved Bjorli Skisenter — drives af Parkly med nummerpladegenkendelse.' },
  sv: { title: 'Parkering vid Bjorli Skisenter, Norge', description: 'Så fungerar parkering och betalning på P1 och P2 vid Bjorli Skisenter — sköts av Parkly med registreringsskyltigenkänning.' },
};
(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>).personvern = {
  no: { title: 'Personvern | Bjorli', description: 'Slik behandler Bjorli Skisenter AS personopplysninger, informasjonskapsler og henvendelser via bjorli.no.' },
  en: { title: 'Privacy policy – personal data and cookies | Bjorli', description: 'How Bjorli Skisenter AS processes personal data, cookies and enquiries on bjorli.no.' },
  de: { title: 'Datenschutz | Bjorli', description: 'Wie die Bjorli Skisenter AS personenbezogene Daten, Cookies und Anfragen über bjorli.no verarbeitet.' },
  nl: { title: 'Privacybeleid – persoonsgegevens en cookies | Bjorli', description: 'Hoe Bjorli Skisenter AS persoonsgegevens, cookies en aanvragen via bjorli.no verwerkt.' },
  da: { title: 'Privatliv | Bjorli', description: 'Sådan behandler Bjorli Skisenter AS personoplysninger, cookies og henvendelser via bjorli.no.' },
  sv: { title: 'Integritet | Bjorli', description: 'Så behandlar Bjorli Skisenter AS personuppgifter, cookies och förfrågningar via bjorli.no.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>).salgsbetingelser = {
  no: { title: 'Salgsbetingelser | Bjorli', description: 'Generelle salgsbetingelser ved kjøp av heiskort og andre produkter på nett hos Bjorli Skisenter AS.' },
  en: { title: 'Terms of sale | Bjorli', description: 'General terms of sale for online purchases of lift passes and other products from Bjorli Skisenter AS.' },
  de: { title: 'Verkaufsbedingungen | Bjorli', description: 'Allgemeine Verkaufsbedingungen für den Online-Kauf von Skipässen und anderen Produkten bei Bjorli Skisenter AS.' },
  nl: { title: 'Verkoopvoorwaarden | Bjorli', description: 'Algemene verkoopvoorwaarden voor online aankopen van skipassen en andere producten bij Bjorli Skisenter AS.' },
  da: { title: 'Salgsbetingelser | Bjorli', description: 'Generelle salgsbetingelser ved onlinekøb af liftkort og andre produkter hos Bjorli Skisenter AS.' },
  sv: { title: 'Försäljningsvillkor | Bjorli', description: 'Allmänna försäljningsvillkor vid onlineköp av liftkort och andra produkter hos Bjorli Skisenter AS.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>).handel = {
  no: { title: 'Butikker og handel på Bjorli', description: 'Hvor du handler mat, sportsutstyr og det praktiske på Bjorli — fra dagligvarer til skiservice og bensin.' },
  en: { title: 'Shops and groceries in Bjorli, Norway', description: 'Where to shop in Bjorli: groceries, sports equipment, ski servicing and fuel near the resort.' },
  de: { title: 'Geschäfte und Einkaufen in Bjorli', description: 'Wo man in Bjorli einkauft — Lebensmittel, Sportausrüstung, Skiservice und Tankstelle in der Nähe des Skigebiets.' },
  nl: { title: 'Winkels en boodschappen in Bjorli', description: 'Waar je in Bjorli winkelt — supermarkt, sportzaak, skiservice en tankstation vlak bij het skigebied.' },
  da: { title: 'Butikker og indkøb på Bjorli', description: 'Hvor du handler på Bjorli — dagligvarer, sportsudstyr, skiservice og tankstation tæt på skicentret.' },
  sv: { title: 'Butiker och inköp på Bjorli', description: 'Var du handlar på Bjorli — livsmedel, sportutrustning, skidservice och bensinstation nära skidanläggningen.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>).fiske = {
  no: { title: 'Fiske på Bjorli og i Lesja – ørret og fluefiske', description: 'Fjellvann, klare elver og fluefiskesoner i Lesja. Slik finner du fiskekort, soner og praktisk info før du drar ut.' },
  en: { title: 'Fishing in Bjorli | Trout, mountain lakes and fly fishing', description: 'Fishing in Bjorli and Lesja: mountain lakes, rivers, fly-fishing zones and Lesjaskogsvatnet. Find fishing licences, zones and useful links.' },
  de: { title: 'Angeln in Bjorli und Lesja – Forelle und Fliegenfischen', description: 'Bergseen, klare Flüsse und Fliegenfischzonen in Lesja. Angelkarten, Zonen und nützliche Hinweise für den Tag am Wasser.' },
  nl: { title: 'Vissen op Bjorli en in Lesja – forel en vliegvissen', description: 'Bergmeren, heldere rivieren en vliegviszones in Lesja. Vergunningen, zones en praktische tips voor je visdag.' },
  da: { title: 'Fiskeri på Bjorli og i Lesja – ørred og fluefiskeri', description: 'Fjeldsøer, klare elve og fluefiskezoner i Lesja. Find fiskekort, zoner og praktisk info før du tager ud.' },
  sv: { title: 'Fiske på Bjorli och i Lesja – öring och flugfiske', description: 'Fjällsjöar, klara älvar och flugfiskezoner i Lesja. Hitta fiskekort, zoner och praktisk info inför fiskedagen.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>).gardsbesok = {
  no: { title: 'Gårdsbesøk i Lesja – dyr, kortreist mat og fjellgårder', description: 'Besøk en levende fjellgård i Lesja. Møt dyrene, smak lokal mat og lær hvordan landbruket fungerer høyt til fjells.' },
  en: { title: 'Farm visits near Bjorli | Farms and animals in Lesja', description: 'Farm visits around Bjorli and Lesja: Brendjordsbyen, Bjøkne/Ljosbakken gard and Kolstad Gård, with farm life, places to stay and local food.' },
  de: { title: 'Bauernhofbesuche bei Bjorli – Tiere und regionale Küche', description: 'Besuchen Sie einen lebendigen Bergbauernhof in Lesja. Tiere erleben, regionale Produkte probieren und Landwirtschaft auf 700 Metern verstehen.' },
  nl: { title: 'Boerderijbezoek bij Bjorli – dieren en streekproducten', description: 'Bezoek een werkende bergboerderij in Lesja. Ontmoet de dieren, proef streekproducten en zie hoe landbouw in het hoogland werkt.' },
  da: { title: 'Gårdsbesøg ved Bjorli – dyr, lokal mad og fjeldgårde', description: 'Besøg en levende fjeldgård i Lesja. Mød dyrene, smag lokal mad og se, hvordan landbruget fungerer højt i fjeldet.' },
  sv: { title: 'Gårdsbesök vid Bjorli – djur, närodlat och fjällgårdar', description: 'Besök en levande fjällgård i Lesja. Möt djuren, smaka närproducerat och se hur jordbruket fungerar uppe i fjällen.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>)['golden-train'] = {
  no: { title: 'Golden Train – togtur over Dovrefjell og Raumabanen', description: 'Reis fra Oslo til Åndalsnes via Bjorli med Dovrebanen og Raumabanen. Vid utsikt, fjelltunneler og en av Europas mest dramatiske togstrekninger.' },
  en: { title: 'The Golden Train | Guided trip on the Rauma Line', description: 'The Golden Train is a guided return trip on the Rauma Line from Åndalsnes, past Trollveggen, Kyllingbrua and Vermafossen, with a short stop at Bjorli.' },
  de: { title: 'Golden Train – mit der Bahn von Oslo über Bjorli', description: 'Mit der Dovrebahn und der Raumabahn von Oslo nach Åndalsnes, mit Halt in Bjorli. Eine der spektakulärsten Bahnstrecken Europas.' },
  nl: { title: 'Golden Train – per trein van Oslo naar Åndalsnes', description: 'Reis met de Dovrebanen en Raumabanen van Oslo naar Åndalsnes, met stop in Bjorli. Een van de mooiste treinroutes van Europa.' },
  da: { title: 'Golden Train – med toget fra Oslo til Åndalsnes via Bjorli', description: 'Rejs med Dovrebanen og Raumabanen fra Oslo til Åndalsnes med stop på Bjorli. En af Europas mest dramatiske togture.' },
  sv: { title: 'Golden Train – med tåget från Oslo till Åndalsnes via Bjorli', description: 'Res med Dovrebanan och Raumabanan från Oslo till Åndalsnes med stopp på Bjorli. En av Europas mest dramatiska tågsträckor.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>).romsdalsgondolen = {
  no: { title: 'Romsdalsgondolen – fra Åndalsnes til Nesaksla', description: 'Ta gondolen fra Åndalsnes opp til Nesaksla på 708 meter. Utsikt over Romsdalsfjorden, Trollveggen og Romsdalshornet — kort vei fra Bjorli.' },
  en: { title: 'Romsdalsgondolen | A day trip from Bjorli', description: 'Romsdalsgondolen takes you from Åndalsnes up to Nesaksla, with views over Romsdalen. A good day trip from Bjorli: check opening times and tickets first.' },
  de: { title: 'Romsdalsgondolen – Gondelbahn von Åndalsnes nach Nesaksla', description: 'Mit der Gondel von Åndalsnes auf den Nesaksla (708 m). Blick auf den Romsdalsfjord, die Trollwand und das Romsdalshorn — nahe Bjorli.' },
  nl: { title: 'Romsdalsgondolen – gondel van Åndalsnes naar Nesaksla', description: 'Met de gondel van Åndalsnes naar Nesaksla op 708 m. Uitzicht over de Romsdalsfjord, Trollveggen en Romsdalshornet — kort rijden vanaf Bjorli.' },
  da: { title: 'Romsdalsgondolen – gondol fra Åndalsnes til Nesaksla', description: 'Tag gondolen fra Åndalsnes op til Nesaksla i 708 meters højde. Udsigt over Romsdalsfjorden, Trollveggen og Romsdalshornet — tæt på Bjorli.' },
  sv: { title: 'Romsdalsgondolen – gondol från Åndalsnes till Nesaksla', description: 'Åk gondolen från Åndalsnes upp till Nesaksla på 708 meter. Utsikt över Romsdalsfjorden, Trollveggen och Romsdalshornet — nära Bjorli.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>).sagelva = {
  no: { title: 'Sagelva – kort tur og badekulper nær Bjorli', description: 'Sagelva ligger like ved Bjorli — kort fottur, små fosser og fine kulper for å kjøle føttene en sommerdag.' },
  en: { title: 'Sagelva vasskraftsenter | A summer day out near Bjorli', description: 'Visit Sagelva vasskraftsenter in Lesja for hydropower, local history, guided tours and summer days out with the family near Bjorli.' },
  de: { title: 'Sagelva – kurze Wanderung und Badegumpen bei Bjorli', description: 'Sagelva liegt direkt bei Bjorli — kurze Wanderung, kleine Wasserfälle und Gumpen für die Abkühlung an warmen Sommertagen.' },
  nl: { title: 'Sagelva – korte wandeling en zwemkommen bij Bjorli', description: 'Sagelva ligt vlak bij Bjorli — korte wandeling, kleine watervallen en kommen om af te koelen op een warme zomerdag.' },
  da: { title: 'Sagelva – kort tur og badehuller nær Bjorli', description: 'Sagelva ligger lige ved Bjorli — kort tur, små vandfald og gode huller til en svalende dukkert om sommeren.' },
  sv: { title: 'Sagelva – kort promenad och badhöljor nära Bjorli', description: 'Sagelva ligger alldeles intill Bjorli — kort promenad, små vattenfall och höljor att svalka sig i en sommardag.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>)['sommer/klatring-og-buldring-romsdalen'] = {
  no: { title: 'Klatring og buldring i Romsdalen – kort fra Bjorli', description: 'Romsdalen er et av Norges sterkeste klatreområder. Sportsklatring, buldring, via ferrata og Norsk Tindesenter — alt innen rimelig kjøreavstand fra Bjorli.' },
  en: { title: 'Climbing and bouldering in Romsdalen, Norway | Near Bjorli', description: 'Romsdalen is one of Norway’s leading climbing areas, with sport climbing, bouldering, via ferrata and Norsk Tindesenter within reach of Bjorli.' },
  de: { title: 'Klettern und Bouldern in Romsdal – nahe Bjorli', description: 'Romsdal ist eine der bekanntesten Klettergegenden Norwegens. Sportklettern, Bouldern, Klettersteig und das Norsk Tindesenter — alles in der Nähe von Bjorli.' },
  nl: { title: 'Klimmen en boulderen in Romsdalen – vlak bij Bjorli', description: 'Romsdalen is een van Noorwegens bekendste klimgebieden. Sportklimmen, boulderen, via ferrata en Norsk Tindesenter — op korte rijafstand van Bjorli.' },
  da: { title: 'Klatring og bouldering i Romsdalen – tæt på Bjorli', description: 'Romsdalen er et af Norges stærkeste klatreområder. Sportsklatring, bouldering, via ferrata og Norsk Tindesenter — alt i kort køreafstand fra Bjorli.' },
  sv: { title: 'Klättring och bouldering i Romsdalen – nära Bjorli', description: 'Romsdalen är ett av Norges starkaste klätterområden. Sportklättring, bouldering, via ferrata och Norsk Tindesenter — på kort köravstånd från Bjorli.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>)['sommer/korte-turer'] = {
  no: { title: '10 korte turer rundt Bjorli – familievennlige fotturer', description: 'Ti korte turer i Lesja og Rauma, henta fra heftet «Snartur i Rauma og Lesja». Kart, parkering og praktisk info for hver tur.' },
  en: { title: '10 short walks around Bjorli, Norway | Family walks', description: 'Ten short walks in Lesja and Rauma, taken from the «Snartur i Rauma og Lesja» booklet. Map, parking and practical information for each route.' },
  de: { title: '10 kurze Wanderungen rund um Bjorli – familienfreundlich', description: 'Zehn kurze Wanderungen in Lesja und Rauma aus dem Heft «Snartur i Rauma og Lesja». Karte, Parken und praktische Tipps zu jeder Tour.' },
  nl: { title: '10 korte wandelingen rond Bjorli – gezinsvriendelijk', description: 'Tien korte wandelingen in Lesja en Rauma uit het boekje «Snartur i Rauma og Lesja». Kaart, parkeren en praktische info per route.' },
  da: { title: '10 korte ture rundt om Bjorli – familievenlige vandreture', description: 'Ti korte ture i Lesja og Rauma fra hæftet «Snartur i Rauma og Lesja». Kort, parkering og praktisk info til hver tur.' },
  sv: { title: '10 korta turer runt Bjorli – familjevänliga vandringar', description: 'Tio korta turer i Lesja och Rauma från häftet «Snartur i Rauma og Lesja». Karta, parkering och praktisk info för varje tur.' },
};

(ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>)['sommer/tafjordfjella'] = {
  no: { title: 'Tafjordfjella fra Bjorli | Turforslag og hytter', description: 'Bruk Bjorli og Brøstdalen som utgangspunkt for turer inn i Tafjordfjella, med ruter mot Vakkerstøylen, Pyttbua og flotte fjellområder.' },
  en: { title: 'Tafjordfjella from Bjorli | Hikes, ski tours and huts', description: 'Use Bjorli and Brøstdalen as your base for hikes and ski tours into Tafjordfjella, with routes to Vakkerstøylen, Pyttbua and surrounding mountains.' },
  de: { title: 'Tafjordfjella ab Bjorli – Touren und Hütten', description: 'Bjorli und Brøstdalen als Ausgangspunkt für Wanderungen und Skitouren in das Tafjordfjella – mit Routen zur Vakkerstøylen und Pyttbua.' },
  nl: { title: 'Tafjordfjella vanaf Bjorli – routes en hutten', description: 'Gebruik Bjorli en Brøstdalen als basis voor wandel- en skitochten in Tafjordfjella, met routes naar Vakkerstøylen, Pyttbua en omliggende bergen.' },
  da: { title: 'Tafjordfjella fra Bjorli – ture og hytter', description: 'Brug Bjorli og Brøstdalen som udgangspunkt for ture ind i Tafjordfjella, med ruter mod Vakkerstøylen, Pyttbua og flotte fjeldområder.' },
  sv: { title: 'Tafjordfjella från Bjorli – turförslag och stugor', description: 'Använd Bjorli och Brøstdalen som utgångspunkt för turer in i Tafjordfjella, med rutter mot Vakkerstøylen, Pyttbua och vidsträckta fjäll.' },
};

/**
 * EN-only landing at /ski-holiday-norway. Only the `en` locale is
 * populated — there are no localized variants of this route, and
 * `seoForCanonicalPath` returns null for the other locales so nothing
 * localized is ever generated. Metadata comes from the shared module so
 * the page, SEOHead/PageMeta, the CMS fixture and prerender never drift.
 */
(ROUTE_SEO as Record<string, Partial<Record<Locale, RouteSeoEntry>>>)[
  SKI_HOLIDAY_NORWAY_SLUG
] = {
  en: { ...SKI_HOLIDAY_NORWAY_SEO },
};

/**
 * Route-specific Open Graph / Twitter share images (1200x630, generated
 * from the hero photo already used on each page — see public/og/).
 * Everything not listed here falls back to DEFAULT_OG_IMAGE, a wide aerial
 * shot of the whole destination (village, slopes, Rauma and mountains).
 * Paths are origin-relative; callers prepend the site origin.
 */
export const DEFAULT_OG_IMAGE = '/og/default.jpg';

const ROUTE_OG_IMAGES: Partial<Record<string, string>> = {
  home: '/og/home.jpg',
  sommer: '/og/sommer.jpg',
  skisenter: '/og/skisenter.jpg',
  overnatting: '/og/overnatting.jpg',
  'vaer-og-webkamera': '/og/vaer-og-webkamera.jpg',
  // Bjorli Fjellkafe — pizza around the table (bank/04-servering, DSC03486).
  'mat-og-drikke': '/og/mat-og-drikke.jpg',
  fjellkafe: '/og/mat-og-drikke.jpg',
};

/** Resolve canonical (NO) path → OG image path (same lookup rules as SEO). */
export const ogImageForCanonicalPath = (canonicalPath: string): string => {
  if (canonicalPath === '/') return ROUTE_OG_IMAGES.home ?? DEFAULT_OG_IMAGE;
  const trimmed = canonicalPath.replace(/^\//, '');
  return (
    ROUTE_OG_IMAGES[trimmed] ?? ROUTE_OG_IMAGES[trimmed.split('/')[0]] ?? DEFAULT_OG_IMAGE
  );
};

/** Resolve canonical (NO) path → SEO entry for the requested locale. */
export const seoForCanonicalPath = (
  canonicalPath: string,
  locale: Locale,
): RouteSeoEntry | null => {
  const map = ROUTE_SEO as Record<string, Record<Locale, RouteSeoEntry>>;
  if (canonicalPath === '/') return map.home?.[locale] ?? null;
  const trimmed = canonicalPath.replace(/^\//, '');
  // Try the full canonical sub-path first (e.g. 'sommer/korte-turer'),
  // then fall back to the top-level segment (e.g. 'sommer').
  return map[trimmed]?.[locale] ?? map[trimmed.split('/')[0]]?.[locale] ?? null;
};