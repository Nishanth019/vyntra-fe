import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguagePicker } from '@/components/language-picker';
import { Button } from '@/components/ui/button';
import { MaxFormWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getLanguage, LANGUAGES, translate, useLanguage, type Language } from '@/lib/i18n';
import { useSession } from '@/lib/session';

/** The first screen after install: shown until this phone picks a language, before login. */
export default function LanguageScreen() {
  const theme = useTheme();
  useLanguage(); // re-render when newer words arrive
  const { chooseLanguage } = useSession();
  // Pre-selected: the phone's own language if it is one of ours, else English.
  const [selected, setSelected] = useState<Language>(getLanguage);
  const [tapped, setTapped] = useState(false);

  // Until a tap the title is in all 4 languages; then title and button are in the tapped one.
  const titles = tapped ? [selected] : LANGUAGES.map((language) => language.code);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <View style={styles.heading}>
            {titles.map((code, index) => (
              <Text
                key={code}
                style={[index === 0 ? styles.title : styles.otherTitle, { color: index === 0 ? theme.text : theme.textSecondary }]}>
                {translate(code, 'language.title')}
              </Text>
            ))}
          </View>
          <LanguagePicker
            value={selected}
            onChange={(language) => {
              setSelected(language);
              setTapped(true);
            }}
          />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button title={translate(selected, 'language.continue')} onPress={() => chooseLanguage(selected)} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: MaxFormWidth,
    alignSelf: 'center',
    gap: Spacing.five,
  },
  heading: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  otherTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  footer: {
    width: '100%',
    maxWidth: MaxFormWidth + Spacing.four * 2,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
});
