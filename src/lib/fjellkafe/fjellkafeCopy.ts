/**
 * Bjorli Fjellkafe — pizza, menu, takeaway, private venue & catering.
 *
 * Node-safe (no asset imports): shared by src/pages/FoodDrink.tsx and
 * scripts/prerender.ts so first HTML and the hydrated page say the same.
 *
 * Fact sources (Faktaregel, CLAUDE.md):
 *   - public/meny/bjorli-fjellkafe-pizza-menu.pdf (owner-supplied, Nov 2026):
 *     pizza Fri–Sun from 12:00, takeaway 418 87 607, pizzas, toppings,
 *     prices, gluten-free base and the wheat-flour/coeliac note.
 *   - Owner, 29.11.2026: Fjellkafe = café (Kafeen), lounge (Loungen) and
 *     loft (Loftet); takeaway, private venue and catering enquiries all go
 *     to 418 87 607.
 * When the PDF changes, update PIZZAS below together with it.
 *
 * Proper names that are NEVER translated: Bjorli, Bjorli Fjellkafe,
 * Kafeen, Loungen, Loftet, Heiskroa, Fjellbua, Avdem, Gangstad Blå,
 * Dovre Brie, Bjorli Fjellmat, San Marzano, fior di latte, pizza names.
 */
import type { Locale } from '../../i18n/locales/types';

export const FJELLKAFE_PHONE_DISPLAY = '418 87 607';
export const FJELLKAFE_PHONE_HREF = 'tel:+4741887607';
export const FJELLKAFE_PHONE_E164 = '+47 418 87 607';
/** Served from public/meny — kept out of search via X-Robots-Tag (build-deploy-headers). */
export const FJELLKAFE_MENU_PDF = '/meny/bjorli-fjellkafe-pizza-menu.pdf';
export const FJELLKAFE_MENU_PREVIEW = '/meny/bjorli-fjellkafe-pizza-menu-640w.webp';
export const FJELLKAFE_MENU_PREVIEW_LG = '/meny/bjorli-fjellkafe-pizza-menu.webp';

export interface PizzaCopy {
  name: string;
  price: number;
  toppings: string;
}

export interface FjellkafeCopy {
  heading: string;
  lede: string;
  body: string;
  servingLabel: string;
  servingValue: string;
  takeawayLabel: string;
  ctaCall: string;
  ctaMenu: string;
  menuFileNote: string;
  menuHeading: string;
  menuIntro: string;
  currency: string;
  glutenNote: string;
  menuMore: string;
  eventsHeading: string;
  eventsBody: string;
  eventsOccasions: string;
  eventsCta: string;
  eventsNote: string;
  otherVenuesHeading: string;
  faq: { q: string; a: string }[];
  alt: {
    slopes: string;
    pizza: string;
    guest: string;
    dining: string;
    lounge: string;
    cafe: string;
    heiskroa: string;
    fjellbua: string;
    menu: string;
  };
  pizzas: PizzaCopy[];
}

const PRICES = [239, 259, 279, 279, 279, 259];
const NAMES = ['Margherita', 'Diavola', 'Sjogg', 'Reinheimen', 'Blå pære', 'Marinara Rinforzata'];
const pizzas = (toppings: string[]): PizzaCopy[] =>
  NAMES.map((name, i) => ({ name, price: PRICES[i], toppings: toppings[i] }));

export const FJELLKAFE_COPY: Record<Locale, FjellkafeCopy> = {
  no: {
    heading: 'Bjorli Fjellkafe',
    lede: 'Hjemmelaget napolitansk-inspirert pizza midt i skisenteret, bakt på langtidshevet, hjemmelaget deig.',
    body: 'På pizzaene finner du rømme og bufast fra Avdem, Gangstad Blå, Dovre Brie og reinpølse fra Bjorli Fjellmat. Kom inn fra bakken til lunsj, del en pizza rundt bordet, eller ta den med hjem til hytta.',
    servingLabel: 'Pizza',
    servingValue: 'Fredag, lørdag og søndag fra kl. 12.00',
    takeawayLabel: 'Take-away',
    ctaCall: 'Ring og bestill take-away',
    ctaMenu: 'Se hele pizzamenyen',
    menuFileNote: 'PDF, 1 side',
    menuHeading: 'Fra pizzamenyen',
    menuIntro: 'Seks pizzaer, alle på samme hjemmelagde deig. I tillegg pizzapinner, fries, gulasjsuppe og egen barnemeny.',
    currency: 'kr',
    glutenNote: 'Alle pizzaer kan lages med glutenfri bunn. Vi bruker hvetemel på kjøkkenet, så gjester med cøliaki bør ta hensyn til spor av gluten.',
    menuMore: 'Allergener, tillegg og barnemeny står i den fullstendige menyen.',
    eventsHeading: 'Selskap, møter og catering',
    eventsBody: 'Bjorli Fjellkafe har Kafeen, Loungen og Loftet under samme tak. Vi tar imot selskap og møter, og lager også mat til arrangementer utenfor huset. Ring oss, så finner vi en løsning som passer dagen, gjestene og budsjettet.',
    eventsOccasions: 'Bryllup, konfirmasjon, jubileum eller firmamøte.',
    eventsCta: 'Ring om selskap eller catering',
    eventsNote: 'Samme nummer for take-away, selskapslokaler og catering.',
    otherVenuesHeading: 'Heiskroa og Fjellbua',
    faq: [
      { q: 'Kan jeg bestille pizza som take-away fra Bjorli Fjellkafe?', a: 'Ja. Pizza serveres fredag, lørdag og søndag fra kl. 12.00. Ring 418 87 607 for å bestille take-away.' },
      { q: 'Kan vi leie lokale eller bestille catering hos Bjorli Fjellkafe?', a: 'Ja. Bjorli Fjellkafe tar imot selskap og møter og lager mat til arrangementer utenfor huset. Ring 418 87 607.' },
    ],
    alt: {
      slopes: 'Bjorli Fjellkafe ved foten av de snødekte skibakkene på Bjorli.',
      pizza: 'Hjemmelaget napolitansk-inspirert pizza med mozzarella og basilikum på Bjorli Fjellkafe.',
      guest: 'Smilende gjest nyter hjemmelaget pizza i hyggelige omgivelser på Bjorli Fjellkafe.',
      dining: 'Hjemmelaget pizza servert rundt bordet på Bjorli Fjellkafe.',
      lounge: 'Loungen på Bjorli Fjellkafe med gule fløyelsstoler rundt langbordet og peisovn.',
      cafe: 'Kafeen på Bjorli Fjellkafe med langbord og lykter.',
      heiskroa: 'Heiskroa ved skibakken på Bjorli med gjester på solterrassen.',
      fjellbua: 'Fjellbua ved påstigningen til Fjellheisen på Bjorli',
      menu: 'Pizzameny for Bjorli Fjellkafe – åpne menyen som PDF.',
    },
    pizzas: pizzas([
      'San Marzano-tomat, fior di latte, basilikum, olivenolje',
      'San Marzano-tomat, fior di latte, italiensk salami, sterk pølse, basilikum',
      'Rømme og bufast fra Avdem, Gangstad Blå, Dovre Brie med pepper, fior di latte',
      'Rømme og bufast fra Avdem, reinpølse fra Bjorli Fjellmat, rødløk, tyttebær',
      'Rømme fra Avdem, blåmuggost, valnøtter, rødløk, pære, fior di latte',
      'San Marzano-tomat, ansjos, oliven, kapers, hvitløk, oregano',
    ]),
  },

  en: {
    heading: 'Bjorli Fjellkafe',
    lede: 'Homemade Neapolitan-inspired pizza right in the ski resort, baked on slow-proved homemade dough.',
    body: 'Toppings include sour cream and bufast cheese from Avdem, Gangstad Blå, Dovre Brie and reindeer sausage from Bjorli Fjellmat. Ski in for lunch, share a pizza round the table, or take it back to the cabin.',
    servingLabel: 'Pizza',
    servingValue: 'Friday, Saturday and Sunday from 12:00',
    takeawayLabel: 'Takeaway',
    ctaCall: 'Call to order takeaway',
    ctaMenu: 'See the full pizza menu',
    menuFileNote: 'PDF in Norwegian, 1 page',
    menuHeading: 'From the pizza menu',
    menuIntro: 'Six pizzas, all on the same homemade dough. Plus pizza sticks, fries, goulash soup and a children’s menu.',
    currency: 'NOK',
    glutenNote: 'Every pizza can be made with a gluten-free base. We use wheat flour in the kitchen, so guests with coeliac disease should be aware of possible traces of gluten.',
    menuMore: 'Allergens, extras and the children’s menu are listed in the full menu.',
    eventsHeading: 'Private parties, meetings and catering',
    eventsBody: 'Bjorli Fjellkafe has Kafeen (the café), Loungen (the lounge) and Loftet (the loft) under one roof. We host private parties and meetings, and also cook for events off-site. Give us a call and we will find an arrangement that suits the day, the guests and the budget.',
    eventsOccasions: 'Weddings, confirmations, anniversaries or company meetings.',
    eventsCta: 'Call about parties or catering',
    eventsNote: 'One number for takeaway, private venues and catering.',
    otherVenuesHeading: 'Heiskroa and Fjellbua',
    faq: [
      { q: 'Can I order takeaway pizza from Bjorli Fjellkafe?', a: 'Yes. Pizza is served Friday, Saturday and Sunday from 12:00. Call +47 418 87 607 to order takeaway.' },
      { q: 'Can we book a venue or catering at Bjorli Fjellkafe?', a: 'Yes. Bjorli Fjellkafe hosts private parties and meetings and cooks for events off-site. Call +47 418 87 607.' },
    ],
    alt: {
      slopes: 'Bjorli Fjellkafe at the foot of the snow-covered ski slopes in Bjorli.',
      pizza: 'Homemade Neapolitan-inspired pizza with mozzarella and basil at Bjorli Fjellkafe.',
      guest: 'Smiling guest enjoying homemade pizza in a cosy setting at Bjorli Fjellkafe.',
      dining: 'Homemade pizza served around the table at Bjorli Fjellkafe.',
      lounge: 'The lounge at Bjorli Fjellkafe with yellow velvet chairs around a long table and a wood stove.',
      cafe: 'The café at Bjorli Fjellkafe with long tables and lanterns.',
      heiskroa: 'Heiskroa by the ski slope in Bjorli, with guests on the sunny terrace.',
      fjellbua: 'Fjellbua at the boarding point for Fjellheisen in Bjorli',
      menu: 'Pizza menu for Bjorli Fjellkafe – open the menu as a PDF.',
    },
    pizzas: pizzas([
      'San Marzano tomato, fior di latte, basil, olive oil',
      'San Marzano tomato, fior di latte, Italian salami, spicy sausage, basil',
      'Sour cream and bufast from Avdem, Gangstad Blå, peppered Dovre Brie, fior di latte',
      'Sour cream and bufast from Avdem, reindeer sausage from Bjorli Fjellmat, red onion, lingonberries',
      'Sour cream from Avdem, blue cheese, walnuts, red onion, pear, fior di latte',
      'San Marzano tomato, anchovies, olives, capers, garlic, oregano',
    ]),
  },

  de: {
    heading: 'Bjorli Fjellkafe',
    lede: 'Hausgemachte Pizza nach neapolitanischer Art mitten im Skigebiet, gebacken auf lange gereiftem, hausgemachtem Teig.',
    body: 'Auf die Pizzen kommen Sauerrahm und Bufast-Käse von Avdem, Gangstad Blå, Dovre Brie und Rentierwurst von Bjorli Fjellmat. Mittags direkt von der Piste herein, eine Pizza am Tisch teilen oder mit in die Hütte nehmen.',
    servingLabel: 'Pizza',
    servingValue: 'Freitag, Samstag und Sonntag ab 12:00 Uhr',
    takeawayLabel: 'Zum Mitnehmen',
    ctaCall: 'Anrufen und Pizza zum Mitnehmen bestellen',
    ctaMenu: 'Ganze Pizzakarte ansehen',
    menuFileNote: 'PDF auf Norwegisch, 1 Seite',
    menuHeading: 'Aus der Pizzakarte',
    menuIntro: 'Sechs Pizzen, alle auf demselben hausgemachten Teig. Dazu Pizzasticks, Pommes, Gulaschsuppe und eine Kinderkarte.',
    currency: 'NOK',
    glutenNote: 'Jede Pizza gibt es auch mit glutenfreiem Boden. In unserer Küche wird Weizenmehl verwendet; Gäste mit Zöliakie sollten mögliche Glutenspuren beachten.',
    menuMore: 'Allergene, Extras und die Kinderkarte stehen in der vollständigen Karte.',
    eventsHeading: 'Feiern, Tagungen und Catering',
    eventsBody: 'Die Bjorli Fjellkafe hat Kafeen (Café), Loungen (Lounge) und Loftet (Dachgeschoss) unter einem Dach. Wir richten Feiern und Tagungen aus und kochen auch für Veranstaltungen außer Haus. Rufen Sie uns an – wir finden eine Lösung, die zum Tag, zu den Gästen und zum Budget passt.',
    eventsOccasions: 'Hochzeit, Konfirmation, Jubiläum oder Firmentreffen.',
    eventsCta: 'Wegen Feier oder Catering anrufen',
    eventsNote: 'Eine Nummer für Abholung, Festräume und Catering.',
    otherVenuesHeading: 'Heiskroa und Fjellbua',
    faq: [
      { q: 'Kann ich Pizza zum Mitnehmen bei der Bjorli Fjellkafe bestellen?', a: 'Ja. Pizza gibt es freitags, samstags und sonntags ab 12:00 Uhr. Bestellungen zum Mitnehmen unter +47 418 87 607.' },
      { q: 'Kann man Räume oder Catering bei der Bjorli Fjellkafe buchen?', a: 'Ja. Die Bjorli Fjellkafe richtet Feiern und Tagungen aus und kocht für Veranstaltungen außer Haus. Rufen Sie +47 418 87 607 an.' },
    ],
    alt: {
      slopes: 'Bjorli Fjellkafe am Fuß der verschneiten Skipisten in Bjorli.',
      pizza: 'Hausgemachte Pizza nach neapolitanischer Art mit Mozzarella und Basilikum in der Bjorli Fjellkafe.',
      guest: 'Lächelnder Gast genießt hausgemachte Pizza in gemütlicher Atmosphäre in der Bjorli Fjellkafe.',
      dining: 'Hausgemachte Pizza, am Tisch serviert in der Bjorli Fjellkafe.',
      lounge: 'Die Lounge der Bjorli Fjellkafe mit gelben Samtsesseln um einen langen Tisch und einem Kaminofen.',
      cafe: 'Das Café der Bjorli Fjellkafe mit langen Tischen und Laternen.',
      heiskroa: 'Heiskroa an der Skipiste in Bjorli mit Gästen auf der sonnigen Terrasse.',
      fjellbua: 'Fjellbua an der Einstiegsstelle des Fjellheisen in Bjorli',
      menu: 'Pizzakarte der Bjorli Fjellkafe – Karte als PDF öffnen.',
    },
    pizzas: pizzas([
      'San-Marzano-Tomate, Fior di Latte, Basilikum, Olivenöl',
      'San-Marzano-Tomate, Fior di Latte, italienische Salami, scharfe Wurst, Basilikum',
      'Sauerrahm und Bufast von Avdem, Gangstad Blå, Dovre Brie mit Pfeffer, Fior di Latte',
      'Sauerrahm und Bufast von Avdem, Rentierwurst von Bjorli Fjellmat, rote Zwiebel, Preiselbeeren',
      'Sauerrahm von Avdem, Blauschimmelkäse, Walnüsse, rote Zwiebel, Birne, Fior di Latte',
      'San-Marzano-Tomate, Sardellen, Oliven, Kapern, Knoblauch, Oregano',
    ]),
  },

  nl: {
    heading: 'Bjorli Fjellkafe',
    lede: 'Huisgemaakte pizza in Napolitaanse stijl midden in het skigebied, gebakken op lang gerezen, huisgemaakt deeg.',
    body: 'Op de pizza’s vind je zure room en bufast-kaas van Avdem, Gangstad Blå, Dovre Brie en rendierworst van Bjorli Fjellmat. Kom ’s middags binnen vanaf de piste, deel een pizza aan tafel of neem hem mee naar je hut.',
    servingLabel: 'Pizza',
    servingValue: 'Vrijdag, zaterdag en zondag vanaf 12.00 uur',
    takeawayLabel: 'Afhalen',
    ctaCall: 'Bel om pizza af te halen',
    ctaMenu: 'Bekijk de volledige pizzakaart',
    menuFileNote: 'PDF in het Noors, 1 pagina',
    menuHeading: 'Van de pizzakaart',
    menuIntro: 'Zes pizza’s, allemaal op hetzelfde huisgemaakte deeg. Daarnaast pizzasticks, friet, goulashsoep en een kindermenu.',
    currency: 'NOK',
    glutenNote: 'Elke pizza kan met een glutenvrije bodem worden gemaakt. In onze keuken gebruiken we tarwebloem; gasten met coeliakie moeten rekening houden met sporen van gluten.',
    menuMore: 'Allergenen, extra’s en het kindermenu staan op de volledige kaart.',
    eventsHeading: 'Feesten, vergaderingen en catering',
    eventsBody: 'Bjorli Fjellkafe heeft Kafeen (het café), Loungen (de lounge) en Loftet (de zolderverdieping) onder één dak. We ontvangen feesten en vergaderingen en koken ook voor evenementen elders. Bel ons, dan zoeken we samen een oplossing die past bij de dag, de gasten en het budget.',
    eventsOccasions: 'Bruiloft, belijdenis, jubileum of bedrijfsbijeenkomst.',
    eventsCta: 'Bel over feest of catering',
    eventsNote: 'Eén nummer voor afhalen, feestzalen en catering.',
    otherVenuesHeading: 'Heiskroa en Fjellbua',
    faq: [
      { q: 'Kan ik bij Bjorli Fjellkafe pizza bestellen om af te halen?', a: 'Ja. Pizza wordt geserveerd op vrijdag, zaterdag en zondag vanaf 12.00 uur. Bel +47 418 87 607 om af te halen.' },
      { q: 'Kunnen we bij Bjorli Fjellkafe een ruimte of catering boeken?', a: 'Ja. Bjorli Fjellkafe ontvangt feesten en vergaderingen en kookt voor evenementen elders. Bel +47 418 87 607.' },
    ],
    alt: {
      slopes: 'Bjorli Fjellkafe aan de voet van de besneeuwde skipistes in Bjorli.',
      pizza: 'Huisgemaakte pizza in Napolitaanse stijl met mozzarella en basilicum bij Bjorli Fjellkafe.',
      guest: 'Lachende gast geniet van huisgemaakte pizza in een gezellige omgeving bij Bjorli Fjellkafe.',
      dining: 'Huisgemaakte pizza aan tafel geserveerd bij Bjorli Fjellkafe.',
      lounge: 'De lounge van Bjorli Fjellkafe met gele fluwelen stoelen rond een lange tafel en een houtkachel.',
      cafe: 'Het café van Bjorli Fjellkafe met lange tafels en lantaarns.',
      heiskroa: 'Heiskroa bij de skipiste in Bjorli, met gasten op het zonnige terras.',
      fjellbua: 'Fjellbua bij het instappunt van de Fjellheisen in Bjorli',
      menu: 'Pizzakaart van Bjorli Fjellkafe – open de kaart als pdf.',
    },
    pizzas: pizzas([
      'San Marzano-tomaat, fior di latte, basilicum, olijfolie',
      'San Marzano-tomaat, fior di latte, Italiaanse salami, pittige worst, basilicum',
      'Zure room en bufast van Avdem, Gangstad Blå, Dovre Brie met peper, fior di latte',
      'Zure room en bufast van Avdem, rendierworst van Bjorli Fjellmat, rode ui, vossenbessen',
      'Zure room van Avdem, blauwe kaas, walnoten, rode ui, peer, fior di latte',
      'San Marzano-tomaat, ansjovis, olijven, kappertjes, knoflook, oregano',
    ]),
  },

  da: {
    heading: 'Bjorli Fjellkafe',
    lede: 'Hjemmelavet pizza i napolitansk stil midt i skicentret, bagt på langtidshævet, hjemmelavet dej.',
    body: 'På pizzaerne finder du cremefraiche og bufast-ost fra Avdem, Gangstad Blå, Dovre Brie og rensdyrpølse fra Bjorli Fjellmat. Kom ind fra pisten til frokost, del en pizza rundt om bordet, eller tag den med hjem i hytten.',
    servingLabel: 'Pizza',
    servingValue: 'Fredag, lørdag og søndag fra kl. 12.00',
    takeawayLabel: 'Takeaway',
    ctaCall: 'Ring og bestil takeaway',
    ctaMenu: 'Se hele pizzamenuen',
    menuFileNote: 'PDF på norsk, 1 side',
    menuHeading: 'Fra pizzamenuen',
    menuIntro: 'Seks pizzaer, alle på den samme hjemmelavede dej. Derudover pizzapinde, pommes frites, gullaschsuppe og en børnemenu.',
    currency: 'NOK',
    glutenNote: 'Alle pizzaer kan laves med glutenfri bund. Vi bruger hvedemel i køkkenet, så gæster med cøliaki bør tage højde for spor af gluten.',
    menuMore: 'Allergener, tilvalg og børnemenu står i den fulde menu.',
    eventsHeading: 'Selskaber, møder og catering',
    eventsBody: 'Bjorli Fjellkafe har Kafeen (caféen), Loungen (loungen) og Loftet (loftet) under samme tag. Vi tager imod selskaber og møder og laver også mad til arrangementer ud af huset. Ring til os, så finder vi en løsning, der passer til dagen, gæsterne og budgettet.',
    eventsOccasions: 'Bryllup, konfirmation, jubilæum eller firmamøde.',
    eventsCta: 'Ring om selskab eller catering',
    eventsNote: 'Samme nummer til takeaway, selskabslokaler og catering.',
    otherVenuesHeading: 'Heiskroa og Fjellbua',
    faq: [
      { q: 'Kan jeg bestille pizza som takeaway fra Bjorli Fjellkafe?', a: 'Ja. Pizza serveres fredag, lørdag og søndag fra kl. 12.00. Ring +47 418 87 607 for at bestille takeaway.' },
      { q: 'Kan vi leje lokaler eller bestille catering hos Bjorli Fjellkafe?', a: 'Ja. Bjorli Fjellkafe tager imod selskaber og møder og laver mad til arrangementer ud af huset. Ring +47 418 87 607.' },
    ],
    alt: {
      slopes: 'Bjorli Fjellkafe ved foden af de snedækkede skipister på Bjorli.',
      pizza: 'Hjemmelavet pizza i napolitansk stil med mozzarella og basilikum på Bjorli Fjellkafe.',
      guest: 'Smilende gæst nyder hjemmelavet pizza i hyggelige omgivelser på Bjorli Fjellkafe.',
      dining: 'Hjemmelavet pizza serveret rundt om bordet på Bjorli Fjellkafe.',
      lounge: 'Loungen på Bjorli Fjellkafe med gule velourstole omkring et langbord og en brændeovn.',
      cafe: 'Caféen på Bjorli Fjellkafe med langborde og lanterner.',
      heiskroa: 'Heiskroa ved skipisten på Bjorli med gæster på den solrige terrasse.',
      fjellbua: 'Fjellbua ved påstigningen til Fjellheisen på Bjorli',
      menu: 'Pizzamenu for Bjorli Fjellkafe – åbn menuen som PDF.',
    },
    pizzas: pizzas([
      'San Marzano-tomat, fior di latte, basilikum, olivenolie',
      'San Marzano-tomat, fior di latte, italiensk salami, stærk pølse, basilikum',
      'Cremefraiche og bufast fra Avdem, Gangstad Blå, Dovre Brie med peber, fior di latte',
      'Cremefraiche og bufast fra Avdem, rensdyrpølse fra Bjorli Fjellmat, rødløg, tyttebær',
      'Cremefraiche fra Avdem, blåskimmelost, valnødder, rødløg, pære, fior di latte',
      'San Marzano-tomat, ansjoser, oliven, kapers, hvidløg, oregano',
    ]),
  },

  sv: {
    heading: 'Bjorli Fjellkafe',
    lede: 'Hemlagad pizza i napolitansk stil mitt i skidanläggningen, bakad på långjäst, hemlagad deg.',
    body: 'På pizzorna hittar du gräddfil och bufast-ost från Avdem, Gangstad Blå, Dovre Brie och renkorv från Bjorli Fjellmat. Kom in från backen till lunch, dela en pizza runt bordet eller ta med den hem till stugan.',
    servingLabel: 'Pizza',
    servingValue: 'Fredag, lördag och söndag från kl. 12.00',
    takeawayLabel: 'Avhämtning',
    ctaCall: 'Ring och beställ avhämtning',
    ctaMenu: 'Se hela pizzamenyn',
    menuFileNote: 'PDF på norska, 1 sida',
    menuHeading: 'Från pizzamenyn',
    menuIntro: 'Sex pizzor, alla på samma hemlagade deg. Dessutom pizzapinnar, pommes frites, gulaschsoppa och en barnmeny.',
    currency: 'NOK',
    glutenNote: 'Alla pizzor kan göras med glutenfri botten. Vi använder vetemjöl i köket, så gäster med celiaki bör räkna med spår av gluten.',
    menuMore: 'Allergener, tillval och barnmeny finns i den fullständiga menyn.',
    eventsHeading: 'Fest, möten och catering',
    eventsBody: 'Bjorli Fjellkafe har Kafeen (kaféet), Loungen (loungen) och Loftet (loftet) under samma tak. Vi tar emot fester och möten och lagar också mat till evenemang på annan plats. Ring oss, så hittar vi en lösning som passar dagen, gästerna och budgeten.',
    eventsOccasions: 'Bröllop, konfirmation, jubileum eller företagsmöte.',
    eventsCta: 'Ring om fest eller catering',
    eventsNote: 'Samma nummer för avhämtning, festlokaler och catering.',
    otherVenuesHeading: 'Heiskroa och Fjellbua',
    faq: [
      { q: 'Kan jag beställa pizza för avhämtning från Bjorli Fjellkafe?', a: 'Ja. Pizza serveras fredag, lördag och söndag från kl. 12.00. Ring +47 418 87 607 för att beställa avhämtning.' },
      { q: 'Kan vi hyra lokal eller beställa catering hos Bjorli Fjellkafe?', a: 'Ja. Bjorli Fjellkafe tar emot fester och möten och lagar mat till evenemang på annan plats. Ring +47 418 87 607.' },
    ],
    alt: {
      slopes: 'Bjorli Fjellkafe vid foten av de snötäckta skidbackarna i Bjorli.',
      pizza: 'Hemlagad pizza i napolitansk stil med mozzarella och basilika på Bjorli Fjellkafe.',
      guest: 'Leende gäst njuter av hemlagad pizza i trivsam miljö på Bjorli Fjellkafe.',
      dining: 'Hemlagad pizza serverad runt bordet på Bjorli Fjellkafe.',
      lounge: 'Loungen på Bjorli Fjellkafe med gula sammetsfåtöljer runt ett långbord och en braskamin.',
      cafe: 'Kaféet på Bjorli Fjellkafe med långbord och lyktor.',
      heiskroa: 'Heiskroa vid skidbacken i Bjorli med gäster på den soliga terrassen.',
      fjellbua: 'Fjellbua vid påstigningen till Fjellheisen i Bjorli',
      menu: 'Pizzameny för Bjorli Fjellkafe – öppna menyn som PDF.',
    },
    pizzas: pizzas([
      'San Marzano-tomat, fior di latte, basilika, olivolja',
      'San Marzano-tomat, fior di latte, italiensk salami, stark korv, basilika',
      'Gräddfil och bufast från Avdem, Gangstad Blå, Dovre Brie med peppar, fior di latte',
      'Gräddfil och bufast från Avdem, renkorv från Bjorli Fjellmat, rödlök, lingon',
      'Gräddfil från Avdem, ädelost, valnötter, rödlök, päron, fior di latte',
      'San Marzano-tomat, sardeller, oliver, kapris, vitlök, oregano',
    ]),
  },
};
