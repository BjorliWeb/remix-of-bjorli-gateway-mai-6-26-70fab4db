import { useLanguage } from '@/i18n/LanguageContext';
import type { Locale } from '@/i18n/locales/types';
import PageHero from '@/components/PageHero';
import { getPublishedFoodSnapshot } from '@/lib/food/published';
import { fjellkafeView } from '@/lib/food/views';
import loungeImg from '@/assets/photos/bank/04-servering/bjorli-fjellkafe-lounge-fireplace.webp';
import { FjellkafeSections } from './FoodDrink';

const SUBTITLE: Record<Locale, string> = {
  no: 'Kafeen og Loungen i Bjorli Skisenter',
  en: 'The café and Loungen at Bjorli Ski Resort',
  de: 'Café und Loungen im Bjorli Skisenter',
  nl: 'Het café en Loungen in Bjorli Skisenter',
  da: 'Caféen og Loungen i Bjorli Skisenter',
  sv: 'Kaféet och Loungen i Bjorli Skisenter',
};

/**
 * Fjellkafe page: mirrors exactly the Bjorli Fjellkafe and Loungen sections of
 * Mat og drikke (same component, same published food content), so it updates
 * whenever Mat og drikke does.
 */
const Fjellkafe = () => {
  const { locale, d } = useLanguage();
  const snapshot = getPublishedFoodSnapshot();
  const fk = fjellkafeView(snapshot, locale);
  return (
    <div data-food-revision={snapshot.revisionId}>
      <PageHero title={d.nav.fjellkafe} subtitle={SUBTITLE[locale] ?? SUBTITLE.no} image={loungeImg} alt={fk.alt.lounge} />
      <FjellkafeSections />
    </div>
  );
};

export default Fjellkafe;
