import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AppCard,
  EmptyState,
  ErrorState,
  LoadingState,
  ScoreBar,
  ScreenContainer,
  SectionHeader,
  SyncNotice,
} from '@/components/ui';
import {
  selectAverageScore,
  selectBestScore,
  selectCompletedSessions,
  selectFrequentMisconceptions,
  selectScoreTrend,
  selectTopicComparison,
  selectTotalCompleted,
  useLearningStore,
} from '@/store/useLearningStore';
import { useAuthStore } from '@/store/useAuthStore';
import { colors, radius, spacing, typography } from '@/theme';

const TREND_BAR_MAX_HEIGHT = spacing.xxl * 2;

export default function ProgressScreen() {
  const router = useRouter();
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
        <LoadingState message="Memuat progres belajar..." />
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

  const completed = selectCompletedSessions(sessions);
  const totalCompleted = selectTotalCompleted(sessions);
  const averageScore = selectAverageScore(sessions);
  const bestScore = selectBestScore(sessions);
  const scoreTrend = selectScoreTrend(sessions);
  const topicComparison = selectTopicComparison(sessions);
  const frequentMisconceptions = selectFrequentMisconceptions(sessions);

  if (completed.length === 0) {
    return (
      <ScreenContainer scroll contentContainerStyle={styles.content}>
        <SyncNotice
          message={error}
          pendingCount={pendingCount}
          isSyncing={isLoading}
          onRetry={user ? retrySync : undefined}
        />
        <SectionHeader
          title="Progres Belajar"
          subtitle="Riwayat sesi dan perkembangan kualitas penjelasanmu"
        />
        <AppCard>
          <EmptyState
            title="Belum ada penilaian"
            description="Selesaikan satu sesi mengajar bersama Lumi untuk melihat statistik dan tren skor di sini."
            actionLabel="Mulai Mengajar"
            onActionPress={() => router.push('/create-session')}
          />
        </AppCard>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll contentContainerStyle={styles.content}>
      <SyncNotice
        message={error}
        pendingCount={pendingCount}
        isSyncing={isLoading}
        onRetry={user ? retrySync : undefined}
      />
      <SectionHeader
        title="Progres Belajar"
        subtitle="Perkembangan kualitas penjelasanmu dari waktu ke waktu"
      />

      <View style={styles.statsRow}>
        <AppCard style={styles.statCard} padded={false}>
          <Text style={styles.statValue}>{totalCompleted}</Text>
          <Text style={styles.statLabel} numberOfLines={1}>
            Sesi Selesai
          </Text>
        </AppCard>
        <AppCard style={styles.statCard} padded={false}>
          <Text style={styles.statValue}>{averageScore}</Text>
          <Text style={styles.statLabel} numberOfLines={1}>
            Rata-rata
          </Text>
        </AppCard>
        <AppCard style={styles.statCard} padded={false}>
          <Text style={styles.statValue}>{bestScore}</Text>
          <Text style={styles.statLabel} numberOfLines={1}>
            Tertinggi
          </Text>
        </AppCard>
      </View>

      <SectionHeader
        title="Tren Skor"
        subtitle="Urutan kronologis sesi selesai"
      />
      <AppCard>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.trendRow}>
          {scoreTrend.map((point) => {
            const barHeight = Math.max(
              spacing.md,
              Math.round((point.score / 100) * TREND_BAR_MAX_HEIGHT)
            );
            const barColor =
              point.score >= 75
                ? colors.success
                : point.score >= 50
                  ? colors.primary
                  : colors.warning;

            return (
              <View key={point.sessionId} style={styles.trendItem}>
                <Text style={styles.trendScore}>{point.score}</Text>
                <View style={styles.trendTrack}>
                  <View
                    style={[
                      styles.trendBar,
                      { height: barHeight, backgroundColor: barColor },
                    ]}
                  />
                </View>
                <Text style={styles.trendDate} numberOfLines={1}>
                  {point.dateLabel}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      </AppCard>

      <SectionHeader
        title="Perbandingan Topik"
        subtitle="Rata-rata skor per topik yang diajarkan"
      />
      <AppCard style={styles.topicCard}>
        {topicComparison.map((item) => (
          <ScoreBar
            key={item.topic}
            label={`${item.topic} (${item.sessionCount} sesi)`}
            score={item.averageScore}
          />
        ))}
      </AppCard>

      <SectionHeader
        title="Konsep yang Sering Perlu Diperkuat"
        subtitle="Pola miskonsepsi dari sesi-sesi sebelumnya"
      />
      <AppCard style={styles.misconceptionCard}>
        {frequentMisconceptions.length === 0 ? (
          <Text style={styles.emptyNote}>
            Belum ada miskonsepsi berulang yang tercatat.
          </Text>
        ) : (
          frequentMisconceptions.slice(0, 5).map((item) => (
            <View key={item.concept} style={styles.misconceptionRow}>
              <Text style={styles.misconceptionText}>{item.concept}</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{item.count}x</Text>
              </View>
            </View>
          ))
        )}
      </AppCard>

      <SectionHeader
        title="Riwayat Sesi"
        subtitle="Ketuk sesi untuk melihat rincian penilaian"
      />
      <View style={styles.historyList}>
        {completed.map((session) => (
          <AppCard
            key={session.id}
            onPress={() =>
              router.push({
                pathname: '/assessment',
                params: { sessionId: session.id },
              })
            }
            style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <Text style={styles.topic} numberOfLines={2}>
                {session.topic}
              </Text>
              <View style={styles.scorePill}>
                <Text style={styles.scorePillText}>
                  {session.assessment?.overall ?? 0}
                </Text>
              </View>
            </View>
            <Text style={styles.meta}>
              Level {session.difficulty} •{' '}
              {new Date(
                session.completedAt ?? session.createdAt
              ).toLocaleDateString('id-ID')}
            </Text>
          </AppCard>
        ))}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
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
  trendRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  trendItem: {
    alignItems: 'center',
    gap: spacing.xs,
    minWidth: spacing.xxl,
  },
  trendScore: {
    ...typography.label,
    color: colors.text,
  },
  trendTrack: {
    height: TREND_BAR_MAX_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  trendBar: {
    width: spacing.lg,
    borderRadius: radius.sm,
  },
  trendDate: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  topicCard: {
    gap: spacing.md,
  },
  misconceptionCard: {
    gap: spacing.sm,
  },
  misconceptionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingBottom: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  misconceptionText: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  countBadge: {
    backgroundColor: colors.warningContainer,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
  },
  countText: {
    ...typography.label,
    color: colors.warning,
  },
  emptyNote: {
    ...typography.body,
    color: colors.textSecondary,
  },
  historyList: {
    gap: spacing.sm,
  },
  historyCard: {
    gap: spacing.xs,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  topic: {
    ...typography.subtitle,
    color: colors.text,
    flex: 1,
  },
  scorePill: {
    backgroundColor: colors.primaryContainer,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
  },
  scorePillText: {
    ...typography.label,
    color: colors.primary,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
