import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGES, type Language } from '@/lib/i18n';

/** The 4 languages as 2 x 2 cards, each in its own script; the chosen one has a blue border and a check. */
export function LanguagePicker({ value, onChange }: { value: Language; onChange: (language: Language) => void }) {
  const theme = useTheme();

  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {LANGUAGES.map((language) => {
        const selected = language.code === value;
        return (
          <Pressable
            key={language.code}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${language.name}, ${language.english}`}
            onPress={() => onChange(language.code)}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: theme.surface, borderColor: selected ? theme.primary : theme.border },
              pressed && styles.pressed,
            ]}>
            {selected ? (
              <View style={styles.check}>
                <Icon name="checkCircle" color={theme.primary} size={22} />
              </View>
            ) : null}
            <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.letter, { color: theme.primary }]}>{language.letter}</Text>
            </View>
            <Text style={[styles.name, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
              {language.name}
            </Text>
            <Text style={[styles.english, { color: theme.textSecondary }]} numberOfLines={1}>
              {language.english}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  card: {
    // Two per row, whatever the gap.
    flexBasis: '40%',
    flexGrow: 1,
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.three + 4,
    paddingHorizontal: Spacing.two,
    borderWidth: 1.5,
    borderRadius: Radius.lg,
  },
  pressed: {
    opacity: 0.7,
  },
  check: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
  },
  badge: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  letter: {
    fontSize: 26,
    fontWeight: '700',
  },
  name: {
    fontSize: 19,
    fontWeight: '700',
  },
  english: {
    fontSize: 14,
  },
});
