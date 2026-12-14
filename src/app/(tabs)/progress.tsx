import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  AppButton,
  AppCard,
  DeleteSessionButton,
  EmptyState,
  ErrorState,
  FeatureGateModal,
  LoadingState,
  ProBadge,
  ScoreBar,
  ScoreRing,
  ScreenContainer,
  SectionHeader,
  SyncNotice,
} from '@/components/ui';
import { useAuthStore } from '@/store/useAuthStore';
import {
  selectAverageScore,
  selectBestScore,
  selectCompletedSessions,
  selectDimensionAverages,
  selectFrequentMisconceptions,
  selectRecentActivityDays,
  selectScoreTrend,
  selectStudyStreakDays,
  selectTopicComparison,
  selectTotalCompleted,
  useLearningStore,
  type AssessmentDimensionKey,
} from '@/store/useLearningStore';
import {
  isSubscriptionPro,
  useSubscriptionStore,
} from '@/store/useSubscriptionStore';
import { radius, spacing, typography, useAppTheme } from '@/theme';

const TREND_BAR_MAX_HEIGHT = spacing.xxl * 2;

const DIMENSION_LABELS: Record<AssessmentDimensionKey, string> = {
  conceptualAccuracy: 'Ketepatan Konsep',
  completeness: 'Kelengkapan',
  clarity: 'Kejelasan',
  useOfExamples: 'Penggunaan Contoh',
};

export default function ProgressScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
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
  const [gateVisible, setGateVisible] = useState(false);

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
  const streakDays = selectStudyStreakDays(sessions);
  const scoreTrend = selectScoreTrend(sessions);
  const topicComparison = selectTopicComparison(sessions);
  const frequentMisconceptions = selectFrequentMisconceptions(sessions);
  const dimensionAverages = selectDimensionAverages(sessions);
  const recentDays = selectRecentActivityDays(sessions, 14);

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
        badge={isPro ? <ProBadge label="PRO" size="sm" /> : undefined}
      />

      <AppCard variant="elevated" style={styles.overviewCard}>
        <ScoreRing score={averageScore} size={96} label="Rata-rata" />
        <View style={styles.overviewMetrics}>
          <View style={styles.overviewRow}>
            <Text style={[styles.overviewLabel, { color: colors.textSecondary }]}>
              Sesi Selesai
            </Text>
            <Text style={[styles.overviewValue, { color: colors.text }]}>
              {totalCompleted}
            </Text>
          </View>
          <View style={styles.overviewRow}>
            <Text style={[styles.overviewLabel, { color: colors.textSecondary }]}>
              Skor Tertinggi
            </Text>
            <Text style={[styles.overviewValue, { color: colors.success }]}>
              {bestScore}
            </Text>
          </View>
          <View style={styles.overviewRow}>
            <Text style={[styles.overviewLabel, { color: colors.textSecondary }]}>
              Streak Belajar
            </Text>
            <Text style={[styles.overviewValue, { color: colors.secondary }]}>
              {streakDays} hari
            </Text>
          </View>
        </View>
      </AppCard>

      <SectionHeader
        title="Tren Skor"
        subtitle="Ketuk bar untuk melihat penilaian sesi"
      />
      <AppCard>
        <View style={styles.trendChartContainer}>
          <View
            style={[
              styles.guideLine,
              { bottom: TREND_BAR_MAX_HEIGHT * 0.75 + 22, borderColor: colors.outlineVariant },
            ]}
          />
          <View
            style={[
              styles.guideLine,
              { bottom: TREND_BAR_MAX_HEIGHT * 0.5 + 22, borderColor: colors.outlineVariant },
            ]}
          />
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
                <Pressable
                  key={point.sessionId}
                  onPress={() =>
                    router.push({
                      pathname: '/assessment',
                      params: { sessionId: point.sessionId },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Skor ${point.score} pada ${point.topic}`}
                  style={styles.trendItem}>
                  <Text style={[styles.trendScore, { color: colors.text }]}>
                    {point.score}
                  </Text>
                  <View style={styles.trendTrack}>
                    <View
                      style={[
                        styles.trendBar,
                        { height: barHeight, backgroundColor: barColor },
                      ]}
                    />
                  </View>
                  <Text
                    style={[styles.trendDate, { color: colors.textSecondary }]}
                    numberOfLines={1}>
                    {point.dateLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </AppCard>

      <SectionHeader
        title="Analitik Mendalam"
        subtitle="Kekuatan 4 dimensi & konsistensi 14 hari"
        badge={<ProBadge label="PRO" size="sm" />}
      />

      {isPro && dimensionAverages ? (
        <View style={styles.proAnalyticsWrap}>
          <AppCard variant="elevated" style={styles.topicCard}>
            <View style={styles.insightBannerRow}>
              <View
                style={[
                  styles.insightChip,
                  { backgroundColor: colors.successContainer },
                ]}>
                <Text
                  style={[
                    styles.insightChipText,
                    { color: colors.onSuccessContainer },
                  ]}>
                  Terkuat: {DIMENSION_LABELS[dimensionAverages.strongestKey]}
                </Text>
              </View>
              <View
                style={[
                  styles.insightChip,
                  { backgroundColor: colors.warningContainer },
                ]}>
                <Text
                  style={[styles.insightChipText, { color: colors.warning }]}>
                  Fokus: {DIMENSION_LABELS[dimensionAverages.weakestKey]}
                </Text>
              </View>
            </View>
            <ScoreBar
              label="Ketepatan Konsep"
              score={dimensionAverages.conceptualAccuracy}
              icon="target"
            />
            <ScoreBar
              label="Kelengkapan"
              score={dimensionAverages.completeness}
              icon="format-list-checks"
            />
            <ScoreBar
              label="Kejelasan"
              score={dimensionAverages.clarity}
              icon="lightbulb-outline"
            />
            <ScoreBar
              label="Penggunaan Contoh"
              score={dimensionAverages.useOfExamples}
              icon="puzzle-outline"
            />
          </AppCard>

          <AppCard style={styles.streakCard}>
            <Text style={[styles.cardSubtitle, { color: colors.text }]}>
              Konsistensi 14 Hari Terakhir
            </Text>
            <View style={styles.dotGrid}>
              {recentDays.map((day) => (
                <View key={day.dateKey} style={styles.dotCell}>
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor: day.active
                          ? colors.primary
                          : colors.surfaceVariant,
                        borderColor: day.active
                          ? colors.primary
                          : colors.outlineVariant,
                      },
                    ]}
                  />
                  <Text
                    style={[styles.dotLabel, { color: colors.textMuted }]}>
                    {day.label}
                  </Text>
                </View>
              ))}
            </View>
          </AppCard>
        </View>
      ) : (
        <AppCard variant="pro" style={styles.lockedCard}>
          <View style={styles.lockedHeader}>
            <MaterialCommunityIcons
              name="chart-box-outline"
              size={24}
              color={colors.proAccent}
            />
            <View style={styles.lockedTextGroup}>
              <Text style={[styles.lockedTitle, { color: colors.text }]}>
                Buka Analitik Mendalam Lumi Pro
              </Text>
              <Text
                style={[styles.lockedDesc, { color: colors.onProContainer }]}>
                Lihat breakdown 4 dimensi penjelasan, peta konsistensi 14 hari,
                dan latihan topik miskonsepsi dalam 1 ketukan.
              </Text>
            </View>
          </View>
          <AppButton
            label="Lihat Paket Lumi Pro"
            variant="pro"
            icon="crown-outline"
            onPress={() => setGateVisible(true)}
          />
        </AppCard>
      )}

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
        subtitle={
          isPro
            ? 'Ketuk konsep untuk langsung berlatih ulang'
            : 'Pola miskonsepsi dari sesi-sesi sebelumnya'
        }
      />
      <AppCard style={styles.misconceptionCard}>
        {frequentMisconceptions.length === 0 ? (
          <Text style={[styles.emptyNote, { color: colors.textSecondary }]}>
            Belum ada miskonsepsi berulang yang tercatat.
          </Text>
        ) : (
          frequentMisconceptions.slice(0, 5).map((item) => (
            <Pressable
              key={item.concept}
              onPress={() => {
                if (!isPro) {
                  setGateVisible(true);
                  return;
                }
                router.push({
                  pathname: '/create-session',
                  params: { topic: item.concept.slice(0, 120) },
                });
              }}
              accessibilityRole="button"
              style={[
                styles.misconceptionRow,
                { borderBottomColor: colors.outlineVariant },
              ]}>
              <Text style={[styles.misconceptionText, { color: colors.text }]}>
                {item.concept}
              </Text>
              <View
                style={[
                  styles.countBadge,
                  { backgroundColor: colors.warningContainer },
                ]}>
                <Text style={[styles.countText, { color: colors.warning }]}>
                  {item.count}x
                </Text>
              </View>
            </Pressable>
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
              <Text
                style={[styles.topic, { color: colors.text }]}
                numberOfLines={2}>
                {session.topic}
              </Text>
              <View style={styles.historyActions}>
                <View
                  style={[
                    styles.scorePill,
                    { backgroundColor: colors.primaryContainer },
                  ]}>
                  <Text
                    style={[styles.scorePillText, { color: colors.primary }]}>
                    {session.assessment?.overall ?? 0}
                  </Text>
                </View>
                <DeleteSessionButton
                  sessionId={session.id}
                  topic={session.topic}
                />
              </View>
            </View>
            <Text style={[styles.meta, { color: colors.textSecondary }]}>
              Level {session.difficulty} •{' '}
              {new Date(
                session.completedAt ?? session.createdAt
              ).toLocaleDateString('id-ID')}
            </Text>
          </AppCard>
        ))}
      </View>

      <FeatureGateModal
        visible={gateVisible}
        reason="analytics"
        onDismiss={() => setGateVisible(false)}
        onUpgrade={() => {
          setGateVisible(false);
          router.push('/premium');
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
  overviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  overviewMetrics: {
    flex: 1,
    gap: spacing.xs,
  },
  overviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overviewLabel: {
    ...typography.caption,
  },
  overviewValue: {
    ...typography.title,
  },
  trendChartContainer: {
    position: 'relative',
  },
  guideLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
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
  },
  proAnalyticsWrap: {
    gap: spacing.sm,
  },
  insightBannerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  insightChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  insightChipText: {
    ...typography.caption,
    fontWeight: '700',
  },
  streakCard: {
    gap: spacing.sm,
  },
  cardSubtitle: {
    ...typography.subtitle,
  },
  dotGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  dotCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  dotLabel: {
    ...typography.caption,
    fontSize: 10,
  },
  lockedCard: {
    gap: spacing.sm,
  },
  lockedHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  lockedTextGroup: {
    flex: 1,
    gap: 2,
  },
  lockedTitle: {
    ...typography.subtitle,
  },
  lockedDesc: {
    ...typography.caption,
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
  },
  misconceptionText: {
    ...typography.body,
    flex: 1,
  },
  countBadge: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
  },
  countText: {
    ...typography.label,
  },
  emptyNote: {
    ...typography.body,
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
    flex: 1,
  },
  historyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  scorePill: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
  },
  scorePillText: {
    ...typography.label,
  },
  meta: {
    ...typography.caption,
  },
});
