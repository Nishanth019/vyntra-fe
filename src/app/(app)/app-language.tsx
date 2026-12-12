import { LanguagePicker } from '@/components/language-picker';
import { Screen } from '@/components/ui/screen';
import { useLanguage, useT } from '@/lib/i18n';
import { useSession } from '@/lib/session';

/** Settings > Language: the same 4 cards as the first screen; a tap changes the app at once. */
export default function AppLanguageScreen() {
  const t = useT();
  const { language } = useLanguage();
  const { chooseLanguage } = useSession();

  return (
    <Screen title={t('language.screen_title')} subtitle={t('language.subtitle')}>
      <LanguagePicker value={language} onChange={chooseLanguage} />
    </Screen>
  );
}
