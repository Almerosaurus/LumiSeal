import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  AppCard,
  DeleteSessionButton,
  EmptyState,
  ErrorState,
  LoadingState,
  Mascot,
  ProBadge,
  ScreenContainer,
  SectionHeader,
  SyncNotice,
} from '@/components/ui';
import { FREE_MONTHLY_SESSION_LIMIT } from '@/data/subscriptionPlans';
import { useAuthStore } from '@/store/useAuthStore';
import {
  selectMonthlySessionCount,
  selectStudyStreakDays,
  useLearningStore,
} from '@/store/useLearningStore';
import {
  isSubscriptionPro,
  useSubscriptionStore,
} from '@/store/useSubscriptionStore';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';
import type { LearningSession } from '@/types';

const DIFFICULTY_LABEL: Record<LearningSession['difficulty'], string> = {
  Beginner: 'Pemula',
  Intermediate: 'Menengah',
  Advanced: 'Lanjut',
};

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const profile = useLearningStore((state) => state.profile);
  const sessions = useLearningStore((state) => state.sessions);
  const isLoading = useLearningStore((state) => state.isLoading);
  const error = useLearningStore((state) => state.error);
  const pendingCount = useLearningStore(
    (state) => state.pendingSyncSessionIds.length
  );
  const hydrateUserData = useLearningStore((state) => state.hydrateUserData);
  const user = useAuthStore((state) => state.user);
  const subscription = useSubscriptionStore((state) => state.subscription);

  const isPro = isSubscriptionPro(subscription);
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
  const activeSession = sessions.find((s) => s.status === 'active');
  const averageScore =
    completedSessions.length > 0
      ? Math.round(
          completedSessions.reduce(
            (sum, s) => sum + (s.assessment?.overall ?? 0),
            0
          ) / completedSessions.length
        )
      : 0;
  const streakDays = selectStudyStreakDays(sessions);
  const monthlyCount = selectMonthlySessionCount(sessions);
  const quotaRatio = Math.min(1, monthlyCount / FREE_MONTHLY_SESSION_LIMIT);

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

      <LinearGradient
        colors={colors.heroGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          {isPro ? (
            <Pressable
              onPress={() => router.push('/premium')}
              accessibilityRole="button"
              accessibilityLabel="Kelola Lumi Pro">
              <ProBadge label="LUMI PRO" size="sm" />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => router.push('/premium')}
              accessibilityRole="button"
              accessibilityLabel="Lihat paket Lumi Pro"
              style={styles.freeChip}>
              <MaterialCommunityIcons
                name="crown-outline"
                size={14}
                color="#FDE68A"
              />
              <Text style={styles.freeChipText}>Paket Gratis • Upgrade</Text>
            </Pressable>
          )}
          <View style={styles.streakPill}>
            <MaterialCommunityIcons name="fire" size={15} color="#FCD34D" />
            <Text style={styles.streakText}>{streakDays} hari</Text>
          </View>
        </View>

        <View style={styles.welcomeRow}>
          <Mascot size="md" mood="happy" proCrown={isPro} animated />
          <View style={styles.welcomeText}>
            <Text style={styles.greeting}>Halo, {profile.name}!</Text>
            <Text style={styles.subGreeting}>
              Siap menjelaskan topik baru ke Lumi hari ini?
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => router.push('/create-session')}
          accessibilityRole="button"
          accessibilityLabel="Mulai Mengajar"
          style={({ pressed }) => [
            styles.heroCta,
            pressed && styles.heroCtaPressed,
          ]}>
          <MaterialCommunityIcons
            name="plus-circle"
            size={20}
            color="#08414E"
          />
          <Text style={styles.heroCtaText}>Mulai Mengajar</Text>
        </Pressable>
      </LinearGradient>

      {!isPro ? (
        <AppCard variant="tinted" style={styles.quotaCard}>
          <View style={styles.quotaHeader}>
            <Text style={[styles.quotaTitle, { color: colors.text }]}>
              Kuota Sesi Bulan Ini
            </Text>
            <Text style={[styles.quotaCount, { color: colors.primary }]}>
              {monthlyCount} / {FREE_MONTHLY_SESSION_LIMIT} sesi
            </Text>
          </View>
          <View
            style={[
              styles.quotaTrack,
              { backgroundColor: colors.outlineVariant },
            ]}>
            <View
              style={[
                styles.quotaFill,
                {
                  width: `${Math.round(quotaRatio * 100)}%`,
                  backgroundColor:
                    monthlyCount >= FREE_MONTHLY_SESSION_LIMIT
                      ? colors.warning
                      : colors.primary,
                },
              ]}
            />
          </View>
          <View style={styles.quotaFooter}>
            <Text
              style={[styles.quotaHint, { color: colors.textSecondary }]}>
              {monthlyCount >= FREE_MONTHLY_SESSION_LIMIT
                ? 'Batas gratis tercapai. Upgrade untuk sesi tanpa batas.'
                : 'Upgrade ke Lumi Pro untuk sesi tanpa batas & hingga 10 PDF.'}
            </Text>
            <Pressable
              onPress={() => router.push('/premium')}
              accessibilityRole="button"
              style={styles.quotaLink}>
              <Text style={[styles.quotaLinkText, { color: colors.proAccent }]}>
                Upgrade
              </Text>
            </Pressable>
          </View>
        </AppCard>
      ) : null}

      {activeSession ? (
        <AppCard
          variant="elevated"
          onPress={() => handleOpenSession(activeSession)}
          style={[
            styles.resumeCard,
            { borderColor: colors.secondary },
          ]}>
          <View style={styles.resumeHeader}>
            <View
              style={[
                styles.resumePill,
                { backgroundColor: colors.secondaryContainer },
              ]}>
              <MaterialCommunityIcons
                name="play-circle-outline"
                size={15}
                color={colors.secondary}
              />
              <Text
                style={[
                  styles.resumePillText,
                  { color: colors.onSecondaryContainer },
                ]}>
                Sesi Sedang Berlangsung
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={colors.textMuted}
            />
          </View>
          <Text
            style={[styles.resumeTopic, { color: colors.text }]}
            numberOfLines={2}>
            {activeSession.topic}
          </Text>
          <Text style={[styles.resumeMeta, { color: colors.textSecondary }]}>
            Ketuk untuk lanjut mengajari Lumi ({activeSession.messageCount ??
              activeSession.messages.length}{' '}
            pesan)
          </Text>
        </AppCard>
      ) : null}

      <SectionHeader title="Statistik Belajar" />
      <View style={styles.statsRow}>
        <AppCard style={styles.statCard} padded={false}>
          <View
            style={[
              styles.statIconWrap,
              { backgroundColor: colors.primaryContainer },
            ]}>
            <MaterialCommunityIcons
              name="check-decagram-outline"
              size={18}
              color={colors.primary}
            />
          </View>
          <Text style={[styles.statValue, { color: colors.primary }]}>
            {completedSessions.length}
          </Text>
          <Text
            style={[styles.statLabel, { color: colors.textSecondary }]}
            numberOfLines={1}>
            Sesi Selesai
          </Text>
        </AppCard>
        <AppCard style={styles.statCard} padded={false}>
          <View
            style={[
              styles.statIconWrap,
              { backgroundColor: colors.successContainer },
            ]}>
            <MaterialCommunityIcons
              name="chart-line"
              size={18}
              color={colors.success}
            />
          </View>
          <Text style={[styles.statValue, { color: colors.success }]}>
            {completedSessions.length > 0 ? averageScore : '-'}
          </Text>
          <Text
            style={[styles.statLabel, { color: colors.textSecondary }]}
            numberOfLines={1}>
            Rata-rata
          </Text>
        </AppCard>
        <AppCard style={styles.statCard} padded={false}>
          <View
            style={[
              styles.statIconWrap,
              { backgroundColor: colors.secondaryContainer },
            ]}>
            <MaterialCommunityIcons
              name="fire"
              size={18}
              color={colors.secondary}
            />
          </View>
          <Text style={[styles.statValue, { color: colors.secondary }]}>
            {streakDays}
          </Text>
          <Text
            style={[styles.statLabel, { color: colors.textSecondary }]}
            numberOfLines={1}>
            Streak Hari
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
            mood="curious"
          />
        </AppCard>
      ) : (
        <View style={styles.sessionList}>
          {sessions.slice(0, 5).map((session) => {
            const isCompleted = session.status === 'completed';
            return (
              <AppCard
                key={session.id}
                onPress={() => handleOpenSession(session)}
                style={styles.sessionCard}>
                <View style={styles.sessionRow}>
                  <View
                    style={[
                      styles.statusStripe,
                      {
                        backgroundColor: isCompleted
                          ? colors.success
                          : colors.secondary,
                      },
                    ]}
                  />
                  <View style={styles.sessionBody}>
                    <View style={styles.sessionHeader}>
                      <Text
                        style={[styles.sessionTopic, { color: colors.text }]}
                        numberOfLines={2}>
                        {session.topic}
                      </Text>
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: isCompleted
                              ? colors.successContainer
                              : colors.secondaryContainer,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.badgeText,
                            {
                              color: isCompleted
                                ? colors.onSuccessContainer
                                : colors.onSecondaryContainer,
                            },
                          ]}>
                          {isCompleted
                            ? `Skor ${session.assessment?.overall ?? 0}`
                            : 'Berlangsung'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.sessionMetaRow}>
                      <Text
                        style={[
                          styles.sessionMeta,
                          { color: colors.textSecondary },
                        ]}>
                        Level {DIFFICULTY_LABEL[session.difficulty]} •{' '}
                        {session.documents.length} PDF
                      </Text>
                      <View style={styles.sessionActions}>
                        <DeleteSessionButton
                          sessionId={session.id}
                          topic={session.topic}
                        />
                        <MaterialCommunityIcons
                          name="chevron-right"
                          size={18}
                          color={colors.textMuted}
                        />
                      </View>
                    </View>
                  </View>
                </View>
              </AppCard>
            );
          })}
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
  heroCard: {
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  freeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  freeChipText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  streakText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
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
    color: '#FFFFFF',
  },
  subGreeting: {
    ...typography.body,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  heroCta: {
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  heroCtaPressed: {
    opacity: 0.9,
  },
  heroCtaText: {
    ...typography.subtitle,
    color: '#08414E',
    fontWeight: '700',
  },
  quotaCard: {
    gap: spacing.xs,
  },
  quotaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quotaTitle: {
    ...typography.label,
  },
  quotaCount: {
    ...typography.label,
  },
  quotaTrack: {
    height: 8,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  quotaFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  quotaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  quotaHint: {
    ...typography.caption,
    flex: 1,
  },
  quotaLink: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  quotaLinkText: {
    ...typography.label,
  },
  resumeCard: {
    gap: spacing.xs,
  },
  resumeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resumePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  resumePillText: {
    ...typography.caption,
    fontWeight: '700',
  },
  resumeTopic: {
    ...typography.subtitle,
  },
  resumeMeta: {
    ...typography.caption,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    gap: spacing.xs / 2,
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statValue: {
    ...typography.headline,
  },
  statLabel: {
    ...typography.caption,
    textAlign: 'center',
  },
  sessionList: {
    gap: spacing.sm,
  },
  sessionCard: {
    padding: spacing.sm,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.sm,
  },
  statusStripe: {
    width: 4,
    borderRadius: radius.full,
  },
  sessionBody: {
    flex: 1,
    gap: spacing.xs,
    paddingVertical: 2,
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  sessionTopic: {
    ...typography.subtitle,
    flex: 1,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
    borderRadius: radius.full,
  },
  badgeText: {
    ...typography.label,
    fontSize: 12,
  },
  sessionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sessionMeta: {
    ...typography.caption,
    flex: 1,
  },
  sessionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
