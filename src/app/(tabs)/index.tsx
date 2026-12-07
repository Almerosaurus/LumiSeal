import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppButton,
  AppCard,
  EmptyState,
  ErrorState,
  LoadingState,
  Mascot,
  ScreenContainer,
  SectionHeader,
  SyncNotice,
} from '@/components/ui';
import { useLearningStore } from '@/store/useLearningStore';
import { useAuthStore } from '@/store/useAuthStore';
import { colors, radius, spacing, typography } from '@/theme';
import type { LearningSession } from '@/types';

const DIFFICULTY_LABEL: Record<LearningSession['difficulty'], string> = {
  Beginner: 'Pemula',
  Intermediate: 'Menengah',
  Advanced: 'Lanjut',
};

export default function HomeScreen() {
  const router = useRouter();
  const profile = useLearningStore((state) => state.profile);
  const sessions = useLearningStore((state) => state.sessions);
  const isLoading = useLearningStore((state) => state.isLoading);
  const error = useLearningStore((state) => state.error);
  const pendingCount = useLearningStore(
    (state) => state.pendingSyncSessionIds.length
  );
  const hydrateUserData = useLearningStore((state) => state.hydrateUserData);
  const user = useAuthStore((state) => state.user);
  const retrySync = () => {
    if (user) void hydrateUserData(user);
  };

  if (isLoading && sessions.length === 0) {
    return (
      <ScreenContainer>
        <LoadingState message="Memuat ringkasan belajar..." />
      </ScreenContainer>
    );
  }

  if (error && sessions.length === 0) {
    return (
      <ScreenContainer>
        <ErrorState message={error} onRetry={retrySync} />
      </ScreenContainer>
    );
  }

  const completedSessions = sessions.filter(
    (s) => s.status === 'completed' && s.assessment
  );
  const averageScore =
    completedSessions.length > 0
      ? Math.round(
          completedSessions.reduce(
            (sum, s) => sum + (s.assessment?.overall ?? 0),
            0
          ) / completedSessions.length
        )
      : 0;
  const totalExplanations = sessions.reduce(
    (sum, s) => sum + s.messages.filter((m) => m.sender === 'user').length,
    0
  );

  const handleOpenSession = (session: LearningSession) => {
    if (session.status === 'completed' && session.assessment) {
      router.push({
        pathname: '/assessment',
        params: { sessionId: session.id },
      });
      return;
    }
    router.push({
      pathname: '/chat',
      params: { sessionId: session.id },
    });
  };

  return (
    <ScreenContainer scroll contentContainerStyle={styles.content}>
      <SyncNotice
        message={error}
        pendingCount={pendingCount}
        isSyncing={isLoading}
        onRetry={user ? retrySync : undefined}
      />
      <AppCard style={styles.welcomeCard}>
        <View style={styles.welcomeRow}>
          <Mascot size="md" />
          <View style={styles.welcomeText}>
            <Text style={styles.greeting}>Halo, {profile.name}!</Text>
            <Text style={styles.subGreeting}>
              Siap menjelaskan topik baru ke Lumi hari ini?
            </Text>
          </View>
        </View>
        <AppButton
          label="Mulai Mengajar"
          icon="plus-circle-outline"
          onPress={() => router.push('/create-session')}
        />
      </AppCard>

      <SectionHeader title="Statistik Belajar" />
      <View style={styles.statsRow}>
        <AppCard style={styles.statCard} padded={false}>
          <Text style={styles.statValue}>{completedSessions.length}</Text>
          <Text style={styles.statLabel} numberOfLines={1}>
            Sesi Selesai
          </Text>
        </AppCard>
        <AppCard style={styles.statCard} padded={false}>
          <Text style={styles.statValue}>
            {completedSessions.length > 0 ? averageScore : '-'}
          </Text>
          <Text style={styles.statLabel} numberOfLines={1}>
            Rata-rata
          </Text>
        </AppCard>
        <AppCard style={styles.statCard} padded={false}>
          <Text style={styles.statValue}>{totalExplanations}</Text>
          <Text style={styles.statLabel} numberOfLines={1}>
            Penjelasan
          </Text>
        </AppCard>
      </View>

      <SectionHeader
        title="Sesi Terbaru"
        actionLabel={sessions.length > 0 ? 'Lihat Semua' : undefined}
        onActionPress={
          sessions.length > 0 ? () => router.push('/(tabs)/progress') : undefined
        }
      />

      {sessions.length === 0 ? (
        <AppCard>
          <EmptyState
            title="Belum ada sesi belajar"
            description="Buat sesi pertamamu dan ajari Lumi satu konsep hari ini."
            actionLabel="Buat Sesi Pertama"
            onActionPress={() => router.push('/create-session')}
          />
        </AppCard>
      ) : (
        <View style={styles.sessionList}>
          {sessions.slice(0, 5).map((session) => (
            <AppCard
              key={session.id}
              onPress={() => handleOpenSession(session)}
              style={styles.sessionCard}>
              <View style={styles.sessionHeader}>
                <Text style={styles.sessionTopic} numberOfLines={2}>
                  {session.topic}
                </Text>
                <View
                  style={[
                    styles.badge,
                    session.status === 'completed'
                      ? styles.badgeDone
                      : styles.badgeActive,
                  ]}>
                  <Text
                    style={[
                      styles.badgeText,
                      session.status === 'completed'
                        ? styles.badgeTextDone
                        : styles.badgeTextActive,
                    ]}>
                    {session.status === 'completed'
                      ? `Skor ${session.assessment?.overall ?? 0}`
                      : 'Berlangsung'}
                  </Text>
                </View>
              </View>
              <Text style={styles.sessionMeta}>
                Level {DIFFICULTY_LABEL[session.difficulty]} •{' '}
                {session.documents.length} PDF
              </Text>
            </AppCard>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  welcomeCard: {
    gap: spacing.md,
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
  },
  welcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  welcomeText: {
    flex: 1,
    gap: spacing.xs / 2,
  },
  greeting: {
    ...typography.headline,
    color: colors.onPrimaryContainer,
  },
  subGreeting: {
    ...typography.body,
    color: colors.onPrimaryContainer,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
    gap: spacing.xs / 2,
  },
  statValue: {
    ...typography.headline,
    color: colors.primary,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  sessionList: {
    gap: spacing.sm,
  },
  sessionCard: {
    gap: spacing.xs,
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  sessionTopic: {
    ...typography.subtitle,
    color: colors.text,
    flex: 1,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  badgeDone: {
    backgroundColor: colors.successContainer,
  },
  badgeActive: {
    backgroundColor: colors.secondaryContainer,
  },
  badgeText: {
    ...typography.label,
  },
  badgeTextDone: {
    color: colors.onSuccessContainer,
  },
  badgeTextActive: {
    color: colors.onSecondaryContainer,
  },
  sessionMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
