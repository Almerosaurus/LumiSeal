import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { IconButton } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  EmptyState,
  Mascot,
  ScoreBar,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { useLearningStore } from '@/store/useLearningStore';
import { colors, layout, radius, spacing, typography } from '@/theme';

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
  const trainTrackerRef = session.trainTrackerReference;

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

      {trainTrackerRef ? (
        <AppCard style={styles.listCard}>
          <SectionHeader
            title="Referensi Teknik TrainTracker"
            subtitle={`${trainTrackerRef.name} • ${trainTrackerRef.sport} (${trainTrackerRef.level})`}
          />
          {trainTrackerRef.stale ? (
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingTitle}>Data mungkin kedaluwarsa</Text>
            </View>
          ) : null}
          {trainTrackerRef.muscles ? (
            <Text style={styles.listItem}>
              Otot utama: {trainTrackerRef.muscles}
            </Text>
          ) : null}
          {trainTrackerRef.cue ? (
            <View style={styles.cueBox}>
              <Text style={styles.cueLabel}>Cue Teknik</Text>
              <Text style={styles.cueText}>{trainTrackerRef.cue}</Text>
            </View>
          ) : null}
          {trainTrackerRef.keyPoints.length > 0 ? (
            <View style={styles.refSection}>
              <Text style={styles.refSectionTitle}>
                Poin Kunci & Langkah Gerakan (keyPoints)
              </Text>
              {trainTrackerRef.keyPoints.map((point, idx) => (
                <Text key={idx} style={styles.listItem}>
                  {idx + 1}. {point}
                </Text>
              ))}
            </View>
          ) : null}
          {trainTrackerRef.commonMistakes.length > 0 ? (
            <View style={styles.refSection}>
              <Text style={styles.refSectionTitle}>
                Kesalahan Umum (commonMistakes)
              </Text>
              {trainTrackerRef.commonMistakes.map((mistake, idx) => (
                <Text key={idx} style={styles.listItem}>
                  • {mistake}
                </Text>
              ))}
            </View>
          ) : null}
          {trainTrackerRef.easier || trainTrackerRef.harder ? (
            <View style={styles.refSection}>
              <Text style={styles.refSectionTitle}>Variasi Latihan</Text>
              {trainTrackerRef.easier ? (
                <Text style={styles.listItem}>
                  • Lebih mudah: {trainTrackerRef.easier}
                </Text>
              ) : null}
              {trainTrackerRef.harder ? (
                <Text style={styles.listItem}>
                  • Lebih sulit: {trainTrackerRef.harder}
                </Text>
              ) : null}
            </View>
          ) : null}
        </AppCard>
      ) : null}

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
  pendingBadge: {
    backgroundColor: colors.warningContainer,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs / 2,
  },
  pendingTitle: {
    ...typography.label,
    color: colors.warning,
  },
  cueBox: {
    backgroundColor: colors.primaryContainer,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs / 2,
    marginTop: spacing.xs,
  },
  cueLabel: {
    ...typography.label,
    color: colors.onPrimaryContainer,
  },
  cueText: {
    ...typography.body,
    color: colors.onPrimaryContainer,
  },
  refSection: {
    gap: spacing.xs / 2,
    marginTop: spacing.xs,
  },
  refSectionTitle: {
    ...typography.label,
    color: colors.text,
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
});
