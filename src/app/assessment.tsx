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
});
