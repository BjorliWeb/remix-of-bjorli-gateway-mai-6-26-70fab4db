import SubPage from '@/components/SubPage';
import { useLanguage } from '@/i18n/LanguageContext';
import { FamilyBudget, FjordLink } from '@/components/PlanningGuides';
const Familie = () => {
  const { locale } = useLanguage();
  return <SubPage slug="familie" afterIntro={<div className="container mx-auto max-w-3xl px-4"><FamilyBudget locale={locale}/><FjordLink locale={locale}/></div>} />;
};
export default Familie;
