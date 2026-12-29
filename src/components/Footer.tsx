import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Send, Facebook, Instagram } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { useLocalizedPath } from '@/i18n/useLocalizedPath';
import { getFooter, useCms } from '@/lib/cms';
import { trackPhoneClick, trackEmailClick } from '@/lib/analytics';
import BjorliWordmark from '@/components/BjorliWordmark';
import TikTokIcon from '@/components/icons/TikTokIcon';
import { usePageCopy } from '@/i18n/usePageCopy';
import { SALES_TERMS_COPY } from '@/pages/salesTermsContent';

const Footer = () => {
  const salesTerms = usePageCopy(SALES_TERMS_COPY);
  const { d, t, locale } = useLanguage();
  const lp = useLocalizedPath();
  const footer = useCms(() => getFooter({ language: locale }), [locale]);
  const columns = footer?.columns ?? [];
  const aboutBody = footer?.about ?? d.footer.aboutBody;
  const address = footer?.address ?? d.footer.address;

  return (
    <footer className="relative isolate overflow-hidden text-nav-foreground bg-nav">
      <div className="relative container mx-auto px-6 pt-14 pb-6 lg:pt-16 lg:pb-8">
        {/* Top section — 5 col layout: editorial brand panel + 3 link cols + contact */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.8fr_1fr_1fr_1fr_1.3fr] gap-y-14 md:gap-x-10 lg:gap-x-16">
          {/* 1 — Brand block (editorial panel, visually distinct) */}
          <div className="md:col-span-2 lg:col-span-1 relative lg:pr-10 lg:border-r lg:border-nav-foreground/10">
            <div className="mb-7">
              <BjorliWordmark title={d.meta.siteName} className="h-14 w-auto text-nav-foreground" />
            </div>
            <p className="text-nav-foreground/75 text-[15px] leading-[1.7] max-w-[26rem] mb-7">
              {aboutBody}
            </p>
            <div className="flex items-center gap-3">
              {[
                { Icon: Facebook, href: 'https://www.facebook.com/bjorliskisenter', label: 'Facebook' },
                { Icon: Instagram, href: 'https://www.instagram.com/bjorliskisenter/?hl=en', label: 'Instagram' },
                { Icon: TikTokIcon, href: 'https://www.tiktok.com/@bjorliskisenter', label: 'TikTok' },
              ].map(({ Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="group inline-flex h-11 w-11 items-center justify-center rounded-full border border-nav-foreground/25 bg-nav-foreground/[0.08] text-nav-foreground hover:text-season-foreground hover:border-season hover:bg-season transition-colors shadow-[0_4px_14px_rgba(0,0,0,0.25)]"
                >
                  <Icon className="h-[18px] w-[18px]" />
                </a>
              ))}
            </div>
          </div>

          {/* 2–4 — CMS-driven link columns (winter / summer / plan) */}
          {columns.map((col) => (
            <div key={col.title} className="lg:pt-2">
              <h4 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-season [[data-season=summer]_&]:text-primary-foreground/85 mb-6 whitespace-nowrap flex items-center gap-2">
                <span className="inline-block h-px w-5 bg-season/60" aria-hidden="true" />
                {col.title}
              </h4>
              <ul className="space-y-3.5 text-[14px] text-nav-foreground/80">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      to={lp(link.href)}
                      className="inline-block underline underline-offset-4 decoration-nav-foreground/40 hover:decoration-nav-foreground hover:text-nav-foreground transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* 5 — Contact column (far right) */}
          <div className="md:col-span-2 lg:col-span-1 lg:pt-2">
            <h4 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-season [[data-season=summer]_&]:text-primary-foreground/85 mb-6 whitespace-nowrap flex items-center gap-2">
              <span className="inline-block h-px w-5 bg-season/60" aria-hidden="true" />
              {d.footer.contactTitle}
            </h4>
            <ul className="space-y-4 text-[14px] text-nav-foreground/85">
              <li className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-season/20 ring-1 ring-season/40 text-season shrink-0 mt-0.5">
                  <MapPin className="h-4 w-4" />
                </span>
                <span className="leading-relaxed pt-1.5">{address}</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-season/20 ring-1 ring-season/40 text-season shrink-0">
                  <Phone className="h-4 w-4" />
                </span>
                <a
                  href="tel:+4748152200"
                  className="underline underline-offset-4 decoration-nav-foreground/40 hover:decoration-nav-foreground hover:text-nav-foreground transition-colors"
                  onClick={() => trackPhoneClick({ phone_label: 'main_phone' })}
                >
                  +47 48 15 22 00
                </a>
              </li>
              <li className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-season/20 ring-1 ring-season/40 text-season shrink-0">
                  <Mail className="h-4 w-4" />
                </span>
                <a
                  href="mailto:skisenter@bjorli.no"
                  className="underline underline-offset-4 decoration-nav-foreground/40 hover:decoration-nav-foreground hover:text-nav-foreground transition-colors"
                  onClick={() => trackEmailClick({ email_label: 'main_contact_email' })}
                >
                  skisenter@bjorli.no
                </a>
              </li>
              <li className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-season/20 ring-1 ring-season/40 text-season shrink-0">
                  <Send className="h-4 w-4" />
                </span>
                <Link
                  to={lp('/kontakt')}
                  className="underline underline-offset-4 decoration-nav-foreground/40 hover:decoration-nav-foreground hover:text-nav-foreground transition-colors"
                >
                  {t.contactPage.submitBtn}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Legal bar */}
        <div className="relative mt-16">
          <div
            className="absolute inset-x-0 -top-px h-px"
            aria-hidden="true"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, hsl(var(--nav-foreground) / 0.25) 50%, transparent 100%)',
            }}
          />
          <div className="pt-6 flex flex-col sm:flex-row gap-3 sm:gap-4 justify-between items-start sm:items-center text-[12px] text-nav-foreground/60">
            <div className="tracking-wide order-2 sm:order-1">
              {d.footer.rights} · {d.footer.company}
            </div>
            <div className="flex flex-wrap gap-x-7 gap-y-2 order-1 sm:order-2 uppercase tracking-[0.18em]">
              <Link
                to={lp('/personvern')}
                className="underline underline-offset-4 decoration-nav-foreground/40 hover:decoration-nav-foreground hover:text-nav-foreground transition-colors"
              >
                {d.footer.privacy}
              </Link>
              <Link
                to={lp('/salgsbetingelser')}
                className="underline underline-offset-4 decoration-nav-foreground/40 hover:decoration-nav-foreground hover:text-nav-foreground transition-colors"
              >
                {salesTerms.heading}
              </Link>
              <a
                href="https://bjorli.no/cookies/"
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  // Reopen the in-house consent banner instead of leaving
                  // the page. Keeps layout/styling untouched.
                  e.preventDefault();
                  window.dispatchEvent(new CustomEvent('bjorli:open-consent'));
                }}
                className="underline underline-offset-4 decoration-nav-foreground/40 hover:decoration-nav-foreground hover:text-nav-foreground transition-colors"
              >
                {d.footer.cookies}
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
