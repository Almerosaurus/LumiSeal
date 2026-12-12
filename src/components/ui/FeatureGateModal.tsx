import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Dialog, Portal } from 'react-native-paper';
import { FREE_MAX_PDFS_PER_SESSION, FREE_MONTHLY_SESSION_LIMIT } from '@/data/subscriptionPlans';
import { radius, spacing, typography, useAppTheme } from '@/theme';
import { AppButton } from './AppButton';
import { Mascot } from './Mascot';

export type FeatureGateReason =
  | 'session_limit'
  | 'pdf_limit'
  | 'persona'
  | 'analytics'
  | 'export';

interface FeatureGateModalProps {
  visible: boolean;
  reason: FeatureGateReason;
  onDismiss: () => void;
  onUpgrade: () => void;
}

const GATE_COPY: Record<
  FeatureGateReason,
  { title: string; description: string; bullets: string[] }
> = {
  session_limit: {
    title: 'Batas Sesi Gratis Bulan Ini Tercapai',
    description: `Paket Gratis menyediakan hingga ${FREE_MONTHLY_SESSION_LIMIT} sesi belajar per bulan. Upgrade ke Lumi Pro untuk mengajar tanpa batas.`,
    bullets: [
      'Sesi belajar tanpa batas setiap bulan',
      'Lampiran hingga 10 PDF per sesi',
      '4 gaya mengajar Lumi & analitik mendalam',
    ],
  },
  pdf_limit: {
    title: 'Multi-PDF Tersedia di Lumi Pro',
    description: `Paket Gratis mendukung maksimal ${FREE_MAX_PDFS_PER_SESSION} file PDF per sesi. Lumi Pro memungkinkan hingga 10 PDF sekaligus.`,
    bullets: [
      'Lampirkan hingga 10 PDF per sesi',
      'Sesi belajar bulanan tanpa batas',
      '4 gaya persona Lumi sesuai kebutuhan',
    ],
  },
  persona: {
    title: 'Gaya Mengajar Lumi Eksklusif Pro',
    description:
      'Buka gaya Sokratis, Suportif, dan Tantangan Ujian agar Lumi bertanya sesuai target belajarmu.',
    bullets: [
      'Gaya Sokratis, Suportif & Tantangan Ujian',
      'Sesi tanpa batas & hingga 10 PDF per sesi',
      'Analitik 4 dimensi & ekspor ringkasan',
    ],
  },
  analytics: {
    title: 'Buka Analitik Mendalam Lumi Pro',
    description:
      'Lihat kekuatan & kelemahan dari 4 aspek penjelasan, pola konsistensi 14 hari, dan latihan ulang topik miskonsepsi.',
    bullets: [
      'Breakdown rata-rata 4 dimensi penilaian',
      'Pelacak konsistensi belajar 14 hari',
      'Latih ulang topik miskonsepsi dalam 1 ketukan',
    ],
  },
  export: {
    title: 'Bagikan Ringkasan Penilaian di Lumi Pro',
    description:
      'Salin dan bagikan laporan skor, aspek kuat, dan saran perbaikan Lumi Pro ke catatan atau rekan belajarmu.',
    bullets: [
      'Ringkasan penilaian siap bagikan',
      'Analitik mendalam & pelacak streak',
      'Sesi tanpa batas & multi-PDF',
    ],
  },
};

export function FeatureGateModal({
  visible,
  reason,
  onDismiss,
  onUpgrade,
}: FeatureGateModalProps) {
  const { colors } = useAppTheme();
  const copy = GATE_COPY[reason];

  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onDismiss}
        style={[styles.dialog, { backgroundColor: colors.surface }]}>
        <Dialog.Content style={styles.content}>
          <View style={styles.mascotWrap}>
            <Mascot size="md" mood="proud" proCrown />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            {copy.title}
          </Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {copy.description}
          </Text>
          <View
            style={[
              styles.bulletBox,
              {
                backgroundColor: colors.surfaceVariant,
                borderColor: colors.outlineVariant,
              },
            ]}>
            {copy.bullets.map((item) => (
              <View key={item} style={styles.bulletRow}>
                <MaterialCommunityIcons
                  name="check-circle"
                  size={18}
                  color={colors.proAccent}
                />
                <Text style={[styles.bulletText, { color: colors.text }]}>
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </Dialog.Content>
        <Dialog.Actions style={styles.actions}>
          <AppButton
            label="Lihat Paket Lumi Pro"
            variant="pro"
            icon="crown-outline"
            onPress={onUpgrade}
          />
          <AppButton label="Nanti Saja" variant="ghost" onPress={onDismiss} />
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    borderRadius: radius.xl,
  },
  content: {
    gap: spacing.sm,
  },
  mascotWrap: {
    alignItems: 'center',
    marginBottom: spacing.xs / 2,
  },
  title: {
    ...typography.title,
    textAlign: 'center',
  },
  description: {
    ...typography.body,
    textAlign: 'center',
  },
  bulletBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.sm,
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  bulletText: {
    ...typography.caption,
    flex: 1,
  },
  actions: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
});
