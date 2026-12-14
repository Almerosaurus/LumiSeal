import { useEffect, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { IconButton, TextInput } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  EmptyState,
  ErrorState,
  FeatureGateModal,
  LoadingState,
  Mascot,
  ProBadge,
  ScoreBar,
  ScoreRing,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { ApiError, shouldUseLocalFallback } from '@/services/apiClient';
import { RuasService } from '@/services/ruasService';
import { useLearningStore } from '@/store/useLearningStore';
import {
  isSubscriptionPro,
  useSubscriptionStore,
} from '@/store/useSubscriptionStore';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TIER_LABEL = {
  baru: 'Baru',
  tersertifikasi: 'Tersertifikasi',
  terpercaya: 'Terpercaya',
} as const;

function getOverallSummary(score: number): string {
  if (score >= 85) {
    return 'Penjelasan sudah sangat runtut, jelas, dan mudah diikuti oleh Lumi.';
  }
  if (score >= 70) {
    return 'Penjelasan sudah cukup baik dan terarah. Beberapa detail tambahan akan membuatnya makin kuat.';
  }
  return 'Penjelasan sudah menjadi langkah awal yang bagus. Memperluas alur dan contoh akan membantu Lumi memahami konsepnya lebih utuh.';
}

function getScoreTierLabel(score: number): string {
  if (score >= 85) return 'Luar Biasa';
  if (score >= 70) return 'Baik & Terarah';
  return 'Perlu Pendalaman';
}

export default function AssessmentScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const session = useLearningStore((state) =>
    state.sessions.find((s) => s.id === sessionId)
  );
  const profileRuasUserId = useLearningStore(
    (state) => state.profile.ruasUserId ?? ''
  );
  const updateProfile = useLearningStore((state) => state.updateProfile);
  const loadSession = useLearningStore((state) => state.loadSession);
  const sessionError = useLearningStore((state) => state.error);
  const setSessionRuasCertification = useLearningStore(
    (state) => state.setSessionRuasCertification
  );
  const setSessionRuasCertificationPending = useLearningStore(
    (state) => state.setSessionRuasCertificationPending
  );
  const queueLocalRuasSubmission = useLearningStore(
    (state) => state.queueLocalRuasSubmission
  );
  const retryPendingRuasCertifications = useLearningStore(
    (state) => state.retryPendingRuasCertifications
  );
  const subscription = useSubscriptionStore((state) => state.subscription);
  const isPro = isSubscriptionPro(subscription);

  const isRuasTopic = Boolean(
    session?.topic.toLowerCase().includes('ruas') ||
      session?.ruasCertification ||
      session?.ruasCertificationPending
  );
  const [showRuasPanel, setShowRuasPanel] = useState(isRuasTopic);
  const [ruasUserIdDraft, setRuasUserIdDraft] = useState<string | null>(null);
  const ruasUserId = ruasUserIdDraft ?? profileRuasUserId;
  const [guideVersion, setGuideVersion] = useState('');
  const [ruasSubmitting, setRuasSubmitting] = useState(false);
  const [ruasRetrying, setRuasRetrying] = useState(false);
  const [ruasError, setRuasError] = useState<string | null>(null);
  const [gateVisible, setGateVisible] = useState(false);

  useEffect(() => {
    if (session && session.detailLoaded !== true) {
      void loadSession(session.id);
    }
  }, [session, loadSession]);

  if (session && session.detailLoaded !== true) {
    return (
      <ScreenContainer
        edges={['top', 'bottom', 'left', 'right']}
        contentContainerStyle={styles.emptyWrap}>
        {sessionError ? (
          <ErrorState
            title="Penilaian belum termuat"
            message={sessionError}
            onRetry={() => void loadSession(session.id)}
          />
        ) : (
          <LoadingState message="Memuat hasil penilaian..." />
        )}
      </ScreenContainer>
    );
  }

  if (!session || !session.assessment) {
    return (
      <ScreenContainer
        edges={['top', 'bottom', 'left', 'right']}
        contentContainerStyle={styles.emptyWrap}>
        <EmptyState
          title="Penilaian belum tersedia"
          description="Selesaikan sesi mengajar bersama Lumi terlebih dahulu untuk melihat hasil evaluasi penjelasanmu."
          actionLabel="Kembali ke Beranda"
          onActionPress={() => router.replace('/(tabs)')}
        />
      </ScreenContainer>
    );
  }

  const { assessment } = session;
  const certification = session.ruasCertification;
  const pendingCertification = session.ruasCertificationPending;
  const trainTrackerRef = session.trainTrackerReference;

  const mascotMood =
    assessment.overall >= 80
      ? 'celebrating'
      : assessment.overall >= 65
        ? 'proud'
        : 'happy';

  const handleShareReport = async () => {
    if (!isPro) {
      setGateVisible(true);
      return;
    }
    const summaryText = [
      `Laporan Mengajar LumiSeal — ${session.topic}`,
      `Skor Keseluruhan: ${assessment.overall}/100 (${getScoreTierLabel(assessment.overall)})`,
      `• Ketepatan Konsep: ${assessment.conceptualAccuracy}/100`,
      `• Kelengkapan: ${assessment.completeness}/100`,
      `• Kejelasan: ${assessment.clarity}/100`,
      `• Penggunaan Contoh: ${assessment.useOfExamples}/100`,
      '',
      assessment.recommendations.length > 0
        ? `Saran Berikutnya:\n${assessment.recommendations.map((r) => `- ${r}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    await Share.share({
      title: `Penilaian LumiSeal: ${session.topic}`,
      message: summaryText,
    }).catch(() => undefined);
  };

  const handleSubmitRuasCertification = async () => {
    const trimmedUserId = ruasUserId.trim();
    if (!UUID_V4_PATTERN.test(trimmedUserId)) {
      setRuasError('Masukkan RUAS User ID berupa UUIDv4 yang valid.');
      return;
    }

    setRuasSubmitting(true);
    setRuasError(null);
    const trimmedVersion = guideVersion.trim();

    try {
      if (profileRuasUserId !== trimmedUserId) {
        void updateProfile({ ruasUserId: trimmedUserId }).catch(() => undefined);
      }
      const response = await RuasService.submitCertification({
        sessionId: session.id,
        ruasUserId: trimmedUserId,
        ...(trimmedVersion ? { guideVersion: trimmedVersion } : {}),
      });
      if (response.status === 'synced') {
        setSessionRuasCertification(session.id, response.certification);
      } else {
        setSessionRuasCertificationPending(session.id, response.pending);
      }
    } catch (error) {
      if (shouldUseLocalFallback(error)) {
        queueLocalRuasSubmission(
          {
            sessionId: session.id,
            ruasUserId: trimmedUserId,
            ...(trimmedVersion ? { guideVersion: trimmedVersion } : {}),
          },
          error instanceof Error && error.message
            ? error.message
            : 'Server tidak terjangkau; menunggu sinkronisasi ke RUAS.'
        );
      } else if (
        error instanceof ApiError &&
        error.status === 429 &&
        error.retryAfterSeconds
      ) {
        setRuasError(
          `${error.message} Tunggu sekitar ${error.retryAfterSeconds} detik sebelum mengirim ulang.`
        );
      } else {
        setRuasError(
          error instanceof Error && error.message
            ? error.message
            : 'Gagal mengirim hasil sertifikasi ke RUAS.'
        );
      }
    } finally {
      setRuasSubmitting(false);
    }
  };

  const handleRetryPendingCertification = async () => {
    setRuasRetrying(true);
    setRuasError(null);
    try {
      await retryPendingRuasCertifications(session.id);
    } catch (error) {
      setRuasError(
        error instanceof Error && error.message
          ? error.message
          : 'Gagal mengirim ulang sertifikasi ke RUAS.'
      );
    } finally {
      setRuasRetrying(false);
    }
  };

  return (
    <ScreenContainer
      scroll
      edges={['top', 'bottom', 'left', 'right']}
      contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          size={24}
          iconColor={colors.text}
          onPress={() => router.back()}
          accessibilityLabel="Kembali"
          style={styles.backButton}
        />
        <View style={styles.headerText}>
          <SectionHeader title="Hasil Penilaian" subtitle={session.topic} />
        </View>
      </View>

      <LinearGradient
        colors={colors.heroGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.overallCard}>
        <View style={styles.heroVisualRow}>
          <ScoreRing score={assessment.overall} size={114} invertColors />
          <Mascot size="md" mood={mascotMood} proCrown={isPro} animated />
        </View>
        <View style={styles.tierPill}>
          <Text style={styles.tierPillText}>
            {getScoreTierLabel(assessment.overall)}
          </Text>
        </View>
        <Text style={styles.overallLabel}>Skor Penjelasan Keseluruhan</Text>
        <Text style={styles.overallSummary}>
          {getOverallSummary(assessment.overall)}
        </Text>
      </LinearGradient>

      <SectionHeader title="Rincian Aspek Penjelasan" />
      <AppCard variant="elevated" style={styles.metricsCard}>
        <ScoreBar
          label="Ketepatan Konsep"
          score={assessment.conceptualAccuracy}
          icon="target"
        />
        <ScoreBar
          label="Kelengkapan"
          score={assessment.completeness}
          icon="format-list-checks"
        />
        <ScoreBar
          label="Kejelasan"
          score={assessment.clarity}
          icon="lightbulb-outline"
        />
        <ScoreBar
          label="Penggunaan Contoh"
          score={assessment.useOfExamples}
          icon="puzzle-outline"
        />
      </AppCard>

      <AppCard style={styles.listCard}>
        <View style={styles.cardTitleRow}>
          <MaterialCommunityIcons
            name="alert-decagram-outline"
            size={20}
            color={colors.warning}
          />
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Miskonsepsi yang Terdeteksi
          </Text>
        </View>
        {assessment.misconceptions.length === 0 ? (
          <View
            style={[
              styles.positiveBadge,
              { backgroundColor: colors.successContainer },
            ]}>
            <Text
              style={[
                styles.positiveText,
                { color: colors.onSuccessContainer },
              ]}>
              Tidak ada miskonsepsi utama yang terdeteksi dalam penjelasan ini.
            </Text>
          </View>
        ) : (
          assessment.misconceptions.map((item, idx) => (
            <Text
              key={idx}
              style={[styles.listItem, { color: colors.textSecondary }]}>
              • {item}
            </Text>
          ))
        )}
      </AppCard>

      <AppCard style={styles.listCard}>
        <View style={styles.cardTitleRow}>
          <MaterialCommunityIcons
            name="compass-outline"
            size={20}
            color={colors.primary}
          />
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Konsep untuk Diperkuat
          </Text>
        </View>
        {assessment.conceptsToImprove.length === 0 ? (
          <Text style={[styles.listItem, { color: colors.textSecondary }]}>
            Seluruh konsep inti sudah tercakup dengan baik dalam penjelasan.
          </Text>
        ) : (
          assessment.conceptsToImprove.map((item, idx) => (
            <Text
              key={idx}
              style={[styles.listItem, { color: colors.textSecondary }]}>
              • {item}
            </Text>
          ))
        )}
      </AppCard>

      <AppCard style={styles.listCard}>
        <View style={styles.cardTitleRow}>
          <MaterialCommunityIcons
            name="star-outline"
            size={20}
            color={colors.secondary}
          />
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Saran Penjelasan Berikutnya
          </Text>
        </View>
        {assessment.recommendations.map((item, idx) => (
          <Text
            key={idx}
            style={[styles.listItem, { color: colors.textSecondary }]}>
            • {item}
          </Text>
        ))}
      </AppCard>

      <AppCard variant={isPro ? 'tinted' : 'default'} style={styles.shareCard}>
        <View style={styles.shareHeader}>
          <View style={styles.shareTitleGroup}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Ringkasan Penilaian
            </Text>
            <Text style={[styles.shareSub, { color: colors.textSecondary }]}>
              Bagikan skor & saran belajar sebagai catatan ringkas
            </Text>
          </View>
          {!isPro ? <ProBadge label="PRO" size="sm" /> : null}
        </View>
        <AppButton
          label={
            isPro
              ? 'Bagikan Ringkasan Penilaian'
              : 'Bagikan Ringkasan (Lumi Pro)'
          }
          variant={isPro ? 'outline' : 'pro'}
          icon="share-variant-outline"
          onPress={() => {
            void handleShareReport();
          }}
        />
      </AppCard>

      {trainTrackerRef ? (
        <AppCard style={styles.listCard}>
          <SectionHeader
            title="Referensi Teknik TrainTracker"
            subtitle={`${trainTrackerRef.name} • ${trainTrackerRef.sport} (${trainTrackerRef.level})`}
          />
          {trainTrackerRef.stale ? (
            <View
              style={[
                styles.pendingBadge,
                { backgroundColor: colors.warningContainer },
              ]}>
              <Text style={[styles.pendingTitle, { color: colors.warning }]}>
                Data mungkin kedaluwarsa
              </Text>
            </View>
          ) : null}
          {trainTrackerRef.muscles ? (
            <Text style={[styles.listItem, { color: colors.textSecondary }]}>
              Otot utama: {trainTrackerRef.muscles}
            </Text>
          ) : null}
          {trainTrackerRef.cue ? (
            <View
              style={[
                styles.cueBox,
                { backgroundColor: colors.primaryContainer },
              ]}>
              <Text
                style={[
                  styles.cueLabel,
                  { color: colors.onPrimaryContainer },
                ]}>
                Cue Teknik
              </Text>
              <Text
                style={[
                  styles.cueText,
                  { color: colors.onPrimaryContainer },
                ]}>
                {trainTrackerRef.cue}
              </Text>
            </View>
          ) : null}
          {trainTrackerRef.keyPoints.length > 0 ? (
            <View style={styles.refSection}>
              <Text style={[styles.refSectionTitle, { color: colors.text }]}>
                Poin Kunci & Langkah Gerakan (keyPoints)
              </Text>
              {trainTrackerRef.keyPoints.map((point, idx) => (
                <Text
                  key={idx}
                  style={[styles.listItem, { color: colors.textSecondary }]}>
                  {idx + 1}. {point}
                </Text>
              ))}
            </View>
          ) : null}
          {trainTrackerRef.commonMistakes.length > 0 ? (
            <View style={styles.refSection}>
              <Text style={[styles.refSectionTitle, { color: colors.text }]}>
                Kesalahan Umum (commonMistakes)
              </Text>
              {trainTrackerRef.commonMistakes.map((mistake, idx) => (
                <Text
                  key={idx}
                  style={[styles.listItem, { color: colors.textSecondary }]}>
                  • {mistake}
                </Text>
              ))}
            </View>
          ) : null}
          {trainTrackerRef.easier || trainTrackerRef.harder ? (
            <View style={styles.refSection}>
              <Text style={[styles.refSectionTitle, { color: colors.text }]}>
                Variasi Latihan
              </Text>
              {trainTrackerRef.easier ? (
                <Text
                  style={[styles.listItem, { color: colors.textSecondary }]}>
                  • Lebih mudah: {trainTrackerRef.easier}
                </Text>
              ) : null}
              {trainTrackerRef.harder ? (
                <Text
                  style={[styles.listItem, { color: colors.textSecondary }]}>
                  • Lebih sulit: {trainTrackerRef.harder}
                </Text>
              ) : null}
            </View>
          ) : null}
        </AppCard>
      ) : null}

      {certification ? (
        <AppCard style={styles.listCard}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Sertifikasi Pelapor RUAS
          </Text>
          <View
            style={[
              styles.positiveBadge,
              {
                backgroundColor: certification.passed
                  ? colors.successContainer
                  : colors.errorContainer,
              },
            ]}>
            <Text
              style={[
                styles.positiveText,
                {
                  color: certification.passed
                    ? colors.onSuccessContainer
                    : colors.error,
                },
              ]}>
              {certification.passed
                ? `Lulus Sertifikasi RUAS (Skor ${certification.score})`
                : `Belum Lulus Sertifikasi RUAS (Skor ${certification.score}, minimal 75)`}
            </Text>
          </View>
          <Text style={[styles.listItem, { color: colors.textSecondary }]}>
            Tier Pelapor: {TIER_LABEL[certification.tier]}
          </Text>
          <Text style={[styles.listItem, { color: colors.textSecondary }]}>
            Versi Panduan: {certification.guideVersion}
          </Text>
          <Text style={[styles.listItem, { color: colors.textSecondary }]}>
            RUAS User ID: {certification.ruasUserId}
          </Text>
          {certification.misconceptionCodes.length > 0 ? (
            <Text style={[styles.listItem, { color: colors.textSecondary }]}>
              Konsep perlu diperjelas:{' '}
              {certification.misconceptionCodes.join(', ')}
            </Text>
          ) : null}
        </AppCard>
      ) : pendingCertification?.status === 'pending_sync' ? (
        <AppCard style={styles.ruasCard}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Sertifikasi Pelapor RUAS
          </Text>
          <View
            style={[
              styles.pendingBadge,
              { backgroundColor: colors.warningContainer },
            ]}>
            <Text style={[styles.pendingTitle, { color: colors.warning }]}>
              Menunggu Sinkronisasi
            </Text>
            <Text style={[styles.pendingText, { color: colors.text }]}>
              Hasil evaluasi (skor {pendingCertification.score}/100) tersimpan
              di outbox dan belum dikonfirmasi oleh RUAS. Status belum
              Tersertifikasi sampai RUAS membalas sukses.
            </Text>
          </View>
          <Text style={[styles.listItem, { color: colors.textSecondary }]}>
            RUAS User ID: {pendingCertification.ruasUserId}
          </Text>
          <Text style={[styles.listItem, { color: colors.textSecondary }]}>
            Percobaan kirim: {pendingCertification.attempts}x
          </Text>
          <Text style={[styles.listItem, { color: colors.textSecondary }]}>
            Keterangan terakhir: {pendingCertification.lastError}
          </Text>
          {pendingCertification.retryAfterAt ? (
            <Text style={[styles.listItem, { color: colors.textSecondary }]}>
              Batas Retry-After hingga: {pendingCertification.retryAfterAt}
            </Text>
          ) : null}
          {ruasError ? (
            <Text style={[styles.errorText, { color: colors.error }]}>
              {ruasError}
            </Text>
          ) : null}
          <AppButton
            label="Coba Kirim Ulang ke RUAS"
            icon="sync"
            loading={ruasRetrying}
            disabled={ruasRetrying}
            onPress={handleRetryPendingCertification}
          />
        </AppCard>
      ) : pendingCertification?.status === 'conflict' ? (
        <AppCard style={styles.ruasCard}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Sertifikasi Pelapor RUAS
          </Text>
          <View
            style={[
              styles.positiveBadge,
              { backgroundColor: colors.errorContainer },
            ]}>
            <Text style={[styles.positiveText, { color: colors.error }]}>
              Sinkronisasi Ditolak RUAS (409 Conflict):{' '}
              {pendingCertification.lastError}
            </Text>
          </View>
        </AppCard>
      ) : showRuasPanel || isRuasTopic ? (
        <AppCard style={styles.ruasCard}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Sertifikasi Pelapor RUAS
          </Text>
          <Text style={[styles.listItem, { color: colors.textSecondary }]}>
            Kirim skor evaluasi sesi ini ({assessment.overall}/100) ke Core RUAS.
            Syarat lulus RUAS adalah skor minimal 75 dan tidak ada miskonsepsi
            pada konsep wajib (`incident_type` & `severity`).
          </Text>
          <TextInput
            mode="outlined"
            label="RUAS User ID (UUIDv4)"
            placeholder="Contoh: 3fa85f64-5717-4562-b3fc-2c963f66afa6"
            value={ruasUserId}
            onChangeText={(text) => {
              setRuasUserIdDraft(text);
              if (ruasError) setRuasError(null);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ backgroundColor: colors.surface }}
            outlineColor={colors.outline}
            activeOutlineColor={colors.primary}
          />
          <TextInput
            mode="outlined"
            label="Versi Panduan (Opsional)"
            placeholder="Otomatis dari RUAS (mis. 1.0)"
            value={guideVersion}
            onChangeText={setGuideVersion}
            autoCapitalize="none"
            style={{ backgroundColor: colors.surface }}
            outlineColor={colors.outline}
            activeOutlineColor={colors.primary}
          />
          {ruasError ? (
            <Text style={[styles.errorText, { color: colors.error }]}>
              {ruasError}
            </Text>
          ) : null}
          <AppButton
            label="Kirim Hasil ke RUAS"
            icon="send-check-outline"
            loading={ruasSubmitting}
            disabled={ruasSubmitting}
            onPress={handleSubmitRuasCertification}
          />
        </AppCard>
      ) : (
        <AppButton
          label="Kirim sebagai Sertifikasi Pelapor RUAS"
          variant="outline"
          icon="shield-check-outline"
          onPress={() => setShowRuasPanel(true)}
        />
      )}

      <View style={styles.actions}>
        <AppButton
          label="Lihat Progres"
          variant="outline"
          onPress={() => router.replace('/(tabs)/progress')}
        />
        <AppButton
          label="Kembali ke Beranda"
          onPress={() => router.replace('/(tabs)')}
        />
      </View>

      <FeatureGateModal
        visible={gateVisible}
        reason="export"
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
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  overallCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
  heroVisualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginBottom: spacing.xs,
  },
  tierPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  tierPillText: {
    ...typography.label,
    color: '#FFFFFF',
  },
  overallLabel: {
    ...typography.subtitle,
    color: '#FFFFFF',
  },
  overallSummary: {
    ...typography.body,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
  },
  metricsCard: {
    gap: spacing.md,
  },
  listCard: {
    gap: spacing.xs,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: 2,
  },
  cardTitle: {
    ...typography.subtitle,
  },
  listItem: {
    ...typography.body,
  },
  shareCard: {
    gap: spacing.sm,
  },
  shareHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  shareTitleGroup: {
    flex: 1,
    gap: 2,
  },
  shareSub: {
    ...typography.caption,
  },
  positiveBadge: {
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  positiveText: {
    ...typography.body,
  },
  pendingBadge: {
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs / 2,
  },
  pendingTitle: {
    ...typography.label,
  },
  pendingText: {
    ...typography.caption,
  },
  cueBox: {
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs / 2,
    marginTop: spacing.xs,
  },
  cueLabel: {
    ...typography.label,
  },
  cueText: {
    ...typography.body,
  },
  refSection: {
    gap: spacing.xs / 2,
    marginTop: spacing.xs,
  },
  refSectionTitle: {
    ...typography.label,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  backButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    margin: 0,
  },
  headerText: {
    flex: 1,
  },
  actions: {
    gap: spacing.sm,
  },
  ruasCard: {
    gap: spacing.sm,
  },
  errorText: {
    ...typography.caption,
  },
});
