import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  Mascot,
  ScreenContainer,
} from '@/components/ui';
import { colors, spacing, typography } from '@/theme';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <ScreenContainer
      scroll
      edges={['top', 'bottom', 'left', 'right']}
      contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <Mascot size="lg" />
        <Text style={styles.brand}>LumiSeal</Text>
        <Text style={styles.tagline}>
          Belajar lebih dalam dengan cara mengajari Lumi
        </Text>
      </View>

      <AppCard style={styles.infoCard}>
        <Text style={styles.infoTitle}>Kenapa belajar dengan mengajar?</Text>
        <Text style={styles.infoBody}>
          Lumi adalah murid anjing laut yang selalu ingin tahu. Jelaskan
          topikmu dengan bahasamu sendiri, jawab pertanyaan Lumi, dan lihat
          bagian mana yang sudah kuat.
        </Text>
      </AppCard>

      <View style={styles.footer}>
        <AppButton
          label="Mulai Belajar"
          icon="arrow-right"
          onPress={() => router.replace('/(tabs)')}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  hero: {
    alignItems: 'center',
    marginTop: spacing.xl,
    gap: spacing.sm,
  },
  brand: {
    ...typography.display,
    color: colors.primary,
    marginTop: spacing.sm,
  },
  tagline: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  infoCard: {
    gap: spacing.xs,
  },
  infoTitle: {
    ...typography.subtitle,
    color: colors.text,
  },
  infoBody: {
    ...typography.body,
    color: colors.textSecondary,
  },
  footer: {
    paddingBottom: spacing.md,
  },
});
