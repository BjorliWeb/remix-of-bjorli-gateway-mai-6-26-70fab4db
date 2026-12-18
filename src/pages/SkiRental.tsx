import { Link } from 'react-router-dom';
import { CalendarClock, Clock, Mail, Phone } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLanguage } from '@/i18n/LanguageContext';
import { useLocalizedPath } from '@/i18n/useLocalizedPath';
import type { Locale } from '@/i18n/locales/types';
import PageHero from '@/components/PageHero';
import heroImage from '@/assets/hero-winter.jpg';
import { formatFoodPrice as formatNok } from '@/lib/food/openingHours';
import { FAMILY_PACKAGE_PRICE, MINI_SKI_SCHOOL_PRICE, PRIVATE_LESSONS, SKI_SCHOOL_PRICE_COPY } from '@/lib/skiRental/skiSchoolPrices';

/** Contact details for Intersport Bjorli's rental shop (owner, 18.12.2026). */
const SHOP = {
  name: 'Intersport Bjorli',
  phoneDisplay: '+47 951 42 424',
  phoneHref: 'tel:+4795142424',
  email: 'jan.brude@intersport.no',
};

const COPY: Record<Locale, { contactHeading: string; phone: string; email: string; hours: string; hoursLink: string }> = {
  no: { contactHeading: 'Kontakt skiutleien', phone: 'Telefon', email: 'E-post', hours: 'Skiutleien følger skisenterets åpningstider.', hoursLink: 'Se åpningstider' },
  en: { contactHeading: 'Contact the ski hire', phone: 'Phone', email: 'Email', hours: 'The ski hire follows the ski resort’s opening hours.', hoursLink: 'See opening hours' },
  de: { contactHeading: 'Kontakt zum Skiverleih', phone: 'Telefon', email: 'E-Mail', hours: 'Der Skiverleih richtet sich nach den Öffnungszeiten des Skigebiets.', hoursLink: 'Öffnungszeiten ansehen' },
  nl: { contactHeading: 'Contact met de skiverhuur', phone: 'Telefoon', email: 'E-mail', hours: 'De skiverhuur volgt de openingstijden van het skigebied.', hoursLink: 'Bekijk de openingstijden' },
  da: { contactHeading: 'Kontakt skiudlejningen', phone: 'Telefon', email: 'E-mail', hours: 'Skiudlejningen følger skicentrets åbningstider.', hoursLink: 'Se åbningstider' },
  sv: { contactHeading: 'Kontakta skiduthyrningen', phone: 'Telefon', email: 'E-post', hours: 'Skiduthyrningen följer anläggningens öppettider.', hoursLink: 'Se öppettider' },
};

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

const SkiRental = () => {
  const { t, locale } = useLanguage();
  const lp = useLocalizedPath();
  const s = t.skiRentalPage;
  const c = COPY[locale] ?? COPY.no;
  const p = SKI_SCHOOL_PRICE_COPY[locale] ?? SKI_SCHOOL_PRICE_COPY.no;
  const nok = (value: number) => formatNok(locale, value);

  return (
    <div>
      <PageHero title={s.title} subtitle={s.subtitle} image={heroImage} />
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-4xl">
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-lg text-muted-foreground leading-relaxed mb-12 text-center max-w-[65ch] mx-auto text-pretty">
            {s.desc}
          </motion.p>

          {/* Contact and hours: replaces the former bare link to intersportbjorli.no. */}
          <motion.section
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            aria-labelledby="ski-rental-contact"
            className="grid gap-px overflow-hidden rounded-2xl bg-border/70 ring-1 ring-border/70 shadow-[0_18px_44px_-28px_hsl(var(--season-deep)/0.45)] md:grid-cols-[1.1fr_1fr]"
          >
            <div className="bg-card p-6 md:p-8">
              <h2 id="ski-rental-contact" className="font-display text-2xl md:text-3xl font-bold text-foreground">{c.contactHeading}</h2>
              <p className="mt-1 text-muted-foreground">{SHOP.name}</p>
              <dl className="mt-6 space-y-4">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{c.phone}</dt>
                  <dd className="mt-1">
                    <a href={SHOP.phoneHref} className={`inline-flex min-h-11 items-center gap-2 rounded-md font-display text-xl md:text-2xl font-bold tabular-nums text-foreground hover:text-secondary ${focusRing}`}>
                      <Phone className="h-5 w-5 shrink-0 text-secondary" aria-hidden /> {SHOP.phoneDisplay}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{c.email}</dt>
                  <dd className="mt-1">
                    <a href={`mailto:${SHOP.email}`} className={`inline-flex min-h-11 items-center gap-2 rounded-md break-all font-medium text-secondary underline-offset-4 hover:underline ${focusRing}`}>
                      <Mail className="h-5 w-5 shrink-0" aria-hidden /> {SHOP.email}
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
            <div className="flex flex-col justify-center gap-3 bg-secondary/[0.07] p-6 md:p-8">
              <Clock className="h-6 w-6 text-secondary" aria-hidden />
              <p className="font-display text-lg md:text-xl font-semibold leading-snug text-foreground text-balance">{c.hours}</p>
              <Link to={lp('/apningstider')} className={`inline-flex min-h-11 items-center self-start rounded-md font-medium text-secondary underline-offset-4 hover:underline ${focusRing}`}>
                {c.hoursLink} →
              </Link>
            </div>
          </motion.section>

          {/* Ski school prices from Intersport Bjorli's price sheet, current season. */}
          <motion.section
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            aria-labelledby="ski-school-prices" className="mt-16"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="ski-school-prices" className="font-display text-2xl md:text-3xl font-bold text-foreground">{p.heading}</h2>
              <p className="text-sm font-medium text-muted-foreground">{p.season}</p>
            </div>

            <div className="mt-6 overflow-hidden rounded-2xl bg-border/70 ring-1 ring-border/70 shadow-[0_18px_44px_-28px_hsl(var(--season-deep)/0.45)]">
              <table className="w-full border-collapse bg-card text-left">
                <caption className="bg-secondary/[0.07] px-5 py-4 text-left font-display text-lg font-semibold text-foreground md:px-6">{p.privateHeading}</caption>
                <thead>
                  <tr className="border-y border-border/70 text-[10px] md:text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    <th scope="col" className="px-5 py-3 font-semibold md:px-6">{p.duration}</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">{p.onePerson}</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold md:px-6">{p.extraPerson}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {PRIVATE_LESSONS.map((lesson) => (
                    <tr key={lesson.minutes}>
                      <th scope="row" className="whitespace-nowrap px-5 py-4 font-medium text-foreground md:px-6">{p.minutes(lesson.minutes)}</th>
                      <td className="px-3 py-4 text-right font-display text-lg sm:text-xl md:text-2xl font-bold tabular-nums text-foreground whitespace-nowrap">{nok(lesson.onePerson)}</td>
                      <td className="px-5 py-4 text-right font-display text-base sm:text-lg md:text-xl font-semibold tabular-nums text-foreground/80 whitespace-nowrap md:px-6">{nok(lesson.extraPerson)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="grid gap-px border-t border-border/70 bg-border/70 md:grid-cols-2">
                {[
                  { heading: p.miniHeading, text: p.miniText, price: MINI_SKI_SCHOOL_PRICE },
                  { heading: p.familyHeading, text: p.familyText, price: FAMILY_PACKAGE_PRICE },
                ].map((item) => (
                  <div key={item.heading} className="flex flex-col gap-3 bg-card px-5 py-5 md:px-6">
                    <h3 className="font-display text-lg font-semibold text-foreground">{item.heading}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{item.text}</p>
                    <p className="mt-auto font-display text-2xl md:text-[1.75rem] font-bold tabular-nums text-foreground">{nok(item.price)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2 text-sm text-muted-foreground">
              <p>{p.note}</p>
              <p className="inline-flex items-start gap-2 font-medium text-foreground">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden /> {p.booking}
              </p>
            </div>
          </motion.section>
        </div>
      </section>
    </div>
  );
};

export default SkiRental;
