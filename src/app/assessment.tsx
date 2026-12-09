import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { IconButton, TextInput } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  EmptyState,
  Mascot,
  ScoreBar,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { RuasService } from '@/services/ruasService';
import { useLearningStore } from '@/store/useLearningStore';
import { colors, layout, radius, spacing, typography } from '@/theme';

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

export default function AssessmentScreen() {
  const router = useRouter();
  const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const session = useLearningStore((state) =>
    state.sessions.find((s) => s.id === sessionId)
  );
  const setSessionRuasCertification = useLearningStore(
    (state) => state.setSessionRuasCertification
  );

  const isRuasTopic = Boolean(
    session?.topic.toLowerCase().includes('ruas') || session?.ruasCertification
  );
  const [showRuasPanel, setShowRuasPanel] = useState(isRuasTopic);
  const [ruasUserId, setRuasUserId] = useState('');
  const [guideVersion, setGuideVersion] = useState('');
  const [ruasSubmitting, setRuasSubmitting] = useState(false);
  const [ruasError, setRuasError] = useState<string | null>(null);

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

  const handleSubmitRuasCertification = async () => {
    const trimmedUserId = ruasUserId.trim();
    if (!UUID_V4_PATTERN.test(trimmedUserId)) {
      setRuasError('Masukkan RUAS User ID berupa UUIDv4 yang valid.');
      return;
    }

    setRuasSubmitting(true);
    setRuasError(null);
    try {
      const response = await RuasService.submitCertification({
        sessionId: session.id,
        ruasUserId: trimmedUserId,
        ...(guideVersion.trim() ? { guideVersion: guideVersion.trim() } : {}),
      });
      setSessionRuasCertification(session.id, response.certification);
    } catch (error) {
      setRuasError(
        error instanceof Error && error.message
          ? error.message
          : 'Gagal mengirim hasil sertifikasi ke RUAS.'
      );
    } finally {
      setRuasSubmitting(false);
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
          onPress={() => router.back()}
          accessibilityLabel="Kembali"
          style={styles.backButton}
        />
        <View style={styles.headerText}>
          <SectionHeader title="Hasil Penilaian" subtitle={session.topic} />
        </View>
      </View>

      <AppCard style={styles.overallCard}>
        <Mascot size="md" />
        <Text style={styles.overallLabel}>Skor Penjelasan Keseluruhan</Text>
        <Text style={styles.overallScore}>{assessment.overall}</Text>
        <Text style={styles.overallSummary}>
          {getOverallSummary(assessment.overall)}
        </Text>
      </AppCard>

      <SectionHeader title="Rincian Aspek Penjelasan" />
      <AppCard style={styles.metricsCard}>
        <ScoreBar
          label="Ketepatan Konsep"
          score={assessment.conceptualAccuracy}
        />
        <ScoreBar label="Kelengkapan" score={assessment.completeness} />
        <ScoreBar label="Kejelasan" score={assessment.clarity} />
        <ScoreBar
          label="Penggunaan Contoh"
          score={assessment.useOfExamples}
        />
      </AppCard>

      <AppCard style={styles.listCard}>
        <Text style={styles.cardTitle}>Miskonsepsi yang Terdeteksi</Text>
        {assessment.misconceptions.length === 0 ? (
          <View style={styles.positiveBadge}>
            <Text style={styles.positiveText}>
              Tidak ada miskonsepsi utama yang terdeteksi dalam penjelasan ini.
            </Text>
          </View>
        ) : (
          assessment.misconceptions.map((item, idx) => (
            <Text key={idx} style={styles.listItem}>
              • {item}
            </Text>
          ))
        )}
      </AppCard>

      <AppCard style={styles.listCard}>
        <Text style={styles.cardTitle}>Konsep untuk Diperkuat</Text>
        {assessment.conceptsToImprove.length === 0 ? (
          <Text style={styles.listItem}>
            Seluruh konsep inti sudah tercakup dengan baik dalam penjelasan.
          </Text>
        ) : (
          assessment.conceptsToImprove.map((item, idx) => (
            <Text key={idx} style={styles.listItem}>
              • {item}
            </Text>
          ))
        )}
      </AppCard>

      <AppCard style={styles.listCard}>
        <Text style={styles.cardTitle}>Saran Penjelasan Berikutnya</Text>
        {assessment.recommendations.map((item, idx) => (
          <Text key={idx} style={styles.listItem}>
            • {item}
          </Text>
        ))}
      </AppCard>

      {certification ? (
        <AppCard style={styles.listCard}>
          <Text style={styles.cardTitle}>Sertifikasi Pelapor RUAS</Text>
          <View
            style={[
              styles.positiveBadge,
              !certification.passed && styles.failedBadge,
            ]}>
            <Text
              style={[
                styles.positiveText,
                !certification.passed && styles.failedText,
              ]}>
              {certification.passed
                ? `Lulus Sertifikasi RUAS (Skor ${certification.score})`
                : `Belum Lulus Sertifikasi RUAS (Skor ${certification.score}, minimal 75)`}
            </Text>
          </View>
          <Text style={styles.listItem}>
            Tier Pelapor: {TIER_LABEL[certification.tier]}
          </Text>
          <Text style={styles.listItem}>
            Versi Panduan: {certification.guideVersion}
          </Text>
          <Text style={styles.listItem}>
            RUAS User ID: {certification.ruasUserId}
          </Text>
        </AppCard>
      ) : showRuasPanel || isRuasTopic ? (
        <AppCard style={styles.ruasCard}>
          <Text style={styles.cardTitle}>Sertifikasi Pelapor RUAS</Text>
          <Text style={styles.listItem}>
            Kirim skor evaluasi sesi ini ({assessment.overall}/100) ke Core RUAS.
            Syarat lulus RUAS adalah skor minimal 75.
          </Text>
          <TextInput
            mode="outlined"
            label="RUAS User ID (UUIDv4)"
            placeholder="Contoh: 3fa85f64-5717-4562-b3fc-2c963f66afa6"
            value={ruasUserId}
            onChangeText={(text) => {
              setRuasUserId(text);
              if (ruasError) setRuasError(null);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.textInput}
            outlineColor={colors.outline}
            activeOutlineColor={colors.primary}
          />
          <TextInput
            mode="outlined"
            label="Versi Panduan (Opsional)"
            placeholder="Otomatis dari RUAS atau 1.0"
            value={guideVersion}
            onChangeText={setGuideVersion}
            autoCapitalize="none"
            style={styles.textInput}
            outlineColor={colors.outline}
            activeOutlineColor={colors.primary}
          />
          {ruasError ? <Text style={styles.errorText}>{ruasError}</Text> : null}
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
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
  },
  overallLabel: {
    ...typography.subtitle,
    color: colors.onPrimaryContainer,
  },
  overallScore: {
    ...typography.display,
    color: colors.primary,
  },
  overallSummary: {
    ...typography.body,
    color: colors.onPrimaryContainer,
    textAlign: 'center',
    marginTop: spacing.xs / 2,
  },
  metricsCard: {
    gap: spacing.md,
  },
  listCard: {
    gap: spacing.xs,
  },
  cardTitle: {
    ...typography.subtitle,
    color: colors.text,
  },
  listItem: {
    ...typography.body,
    color: colors.textSecondary,
  },
  positiveBadge: {
    backgroundColor: colors.successContainer,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  positiveText: {
    ...typography.body,
    color: colors.onSuccessContainer,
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
  textInput: {
    backgroundColor: colors.surface,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
  },
  failedBadge: {
    backgroundColor: colors.errorContainer,
  },
  failedText: {
    color: colors.error,
  },
});
