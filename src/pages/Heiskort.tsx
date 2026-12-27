import SubPage from '@/components/SubPage';
import SeasonPassGuideLink from '@/components/SeasonPassGuide';
import { useLanguage } from '@/i18n/LanguageContext';
import { isGuideVisible } from '@/lib/seasonPassGuide';

const Heiskort = () => {
  const { locale } = useLanguage();
  return <SubPage slug="heiskort" afterIntro={isGuideVisible(locale) ? (
    <div className="container mx-auto max-w-3xl px-4 -mt-8 mb-8">
      <SeasonPassGuideLink variant="skiCenter" className="text-left" />
    </div>
  ) : undefined} />;
};
export default Heiskort;
