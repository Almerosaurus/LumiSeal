import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  Mascot,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { useLearningStore } from '@/store/useLearningStore';
import { useAuthStore } from '@/store/useAuthStore';
import { colors, spacing, typography } from '@/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const profile = useLearningStore((state) => state.profile);
  const signOut = useAuthStore((state) => state.signOut);
  const isSubmitting = useAuthStore((state) => state.isSubmitting);
  const sessions = useLearningStore((state) => state.sessions);
  const completedCount = sessions.filter(
    (s) => s.status === 'completed'
  ).length;

  return (
    <ScreenContainer scroll contentContainerStyle={styles.content}>
      <SectionHeader title="Profil" />

      <AppCard style={styles.profileCard}>
        <Mascot size="lg" />
        <Text style={styles.name}>{profile.name}</Text>
        <Text style={styles.email}>{profile.email}</Text>
        <Text style={styles.role}>{profile.role}</Text>
        <Text style={styles.bio}>{profile.bio || 'Belum ada bio.'}</Text>
      </AppCard>

      <AppCard style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Ringkasan Aktivitas</Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Total Sesi</Text>
          <Text style={styles.rowValue}>{sessions.length}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Sesi Selesai</Text>
          <Text style={styles.rowValue}>{completedCount}</Text>
        </View>
      </AppCard>

      <AppButton
        label="Logout"
        icon="logout"
        variant="outline"
        loading={isSubmitting}
        disabled={isSubmitting}
        onPress={async () => {
          await signOut();
          router.replace('/login');
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  profileCard: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    ...typography.headline,
    color: colors.text,
    marginTop: spacing.xs,
  },
  email: {
    ...typography.body,
    color: colors.textSecondary,
  },
  role: {
    ...typography.label,
    color: colors.primary,
  },
  bio: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  summaryCard: {
    gap: spacing.sm,
  },
  summaryTitle: {
    ...typography.subtitle,
    color: colors.text,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  rowValue: {
    ...typography.subtitle,
    color: colors.text,
  },
});
