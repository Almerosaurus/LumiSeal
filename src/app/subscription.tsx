import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { IconButton } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { colors, layout, radius, spacing, typography } from '@/theme';

interface PlanFeature {
  label: string;
  free: string;
  plus: string;
}

const COMPARISON: PlanFeature[] = [
  { label: 'Sesi belajar', free: '5 sesi/bulan', plus: '50 sesi/bulan' },
  { label: 'Penyimpanan', free: '100 MB', plus: '10 GB' },
  { label: 'Model AI', free: 'Standar', plus: 'Lebih mendalam' },
  { label: 'Riwayat', free: '30 hari', plus: 'Tanpa batas' },
  { label: 'Harga', free: 'Rp0', plus: 'Rp29.000/bulan' },
];

export default function SubscriptionScreen() {
  const router = useRouter();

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
        <Text style={styles.headerTitle}>Paket LumiSeal</Text>
      </View>

      <AppCard style={styles.introCard}>
        <Text style={styles.introTitle}>Belajar sesuai ritmemu</Text>
        <Text style={styles.introBody}>
          Mulai gratis dengan kebutuhan dasar, atau buka lebih banyak sesi,
          penyimpanan, dan analisis AI yang lebih mendalam dengan Plus.
        </Text>
        <View style={styles.noticeBadge}>
          <Text style={styles.noticeText}>
            Tampilan paket untuk demo. Belum ada transaksi atau perubahan batas
            penggunaan pada tahap ini.
          </Text>
        </View>
      </AppCard>

      <View style={styles.planList}>
        <AppCard style={styles.planCard}>
          <View style={styles.planHeader}>
            <View>
              <Text style={styles.planName}>Gratis</Text>
              <Text style={styles.planPrice}>Rp0</Text>
              <Text style={styles.planPeriod}>Selamanya</Text>
            </View>
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>Paket Saat Ini</Text>
            </View>
          </View>
          <Text style={styles.planDescription}>
            Untuk mencoba pengalaman learning by teaching dengan Lumi.
          </Text>
          <View style={styles.featureList}>
            <FeatureText text="5 sesi belajar per bulan" />
            <FeatureText text="Penyimpanan 100 MB" />
            <FeatureText text="Model AI standar" />
            <FeatureText text="Riwayat 30 hari" />
          </View>
          <AppButton
            label="Paket Saat Ini"
            icon="check"
            variant="outline"
            disabled
            onPress={() => undefined}
          />
        </AppCard>

        <AppCard style={[styles.planCard, styles.plusCard]}>
          <View style={styles.planHeader}>
            <View>
              <Text style={styles.planName}>Plus</Text>
              <Text style={styles.planPrice}>Rp29.000</Text>
              <Text style={styles.planPeriod}>per bulan</Text>
            </View>
            <View style={styles.plusBadge}>
              <Text style={styles.plusBadgeText}>Rekomendasi</Text>
            </View>
          </View>
          <Text style={styles.planDescription}>
            Untuk pembelajar aktif yang menginginkan ruang dan analisis lebih.
          </Text>
          <View style={styles.featureList}>
            <FeatureText text="50 sesi belajar per bulan" />
            <FeatureText text="Penyimpanan 10 GB" />
            <FeatureText text="Model AI lebih mendalam" />
            <FeatureText text="Riwayat tanpa batas" />
            <FeatureText text="Analisis konsep lebih detail" />
          </View>
          <AppButton
            label="Segera hadir"
            icon="star-outline"
            disabled
            onPress={() => undefined}
          />
        </AppCard>
      </View>

      <SectionHeader title="Bandingkan Paket" />
      <AppCard style={styles.comparisonCard}>
        {COMPARISON.map((item) => (
          <View key={item.label} style={styles.comparisonRow}>
            <Text style={styles.comparisonLabel}>{item.label}</Text>
            <View style={styles.comparisonValues}>
              <Text style={styles.comparisonValue}>{item.free}</Text>
              <Text style={[styles.comparisonValue, styles.plusValue]}>
                {item.plus}
              </Text>
            </View>
          </View>
        ))}
      </AppCard>

      <Text style={styles.footnote}>
        Paket Plus dan payment gateway akan tersedia pada tahap berikutnya.
        Tidak ada pembelian atau perubahan langganan yang dilakukan dari layar
        ini.
      </Text>
    </ScreenContainer>
  );
}

function FeatureText({ text }: { text: string }) {
  return (
    <View style={styles.featureRow}>
      <Text style={styles.featureCheck}>✓</Text>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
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
  headerTitle: {
    ...typography.headline,
    color: colors.text,
    flex: 1,
  },
  introCard: {
    gap: spacing.sm,
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
  },
  introTitle: {
    ...typography.title,
    color: colors.onPrimaryContainer,
  },
  introBody: {
    ...typography.body,
    color: colors.onPrimaryContainer,
  },
  noticeBadge: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  noticeText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  planList: {
    gap: spacing.md,
  },
  planCard: {
    gap: spacing.md,
  },
  plusCard: {
    borderColor: colors.secondary,
    borderWidth: layout.borderWidthMedium,
    backgroundColor: colors.secondaryContainer,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  planName: {
    ...typography.headline,
    color: colors.text,
  },
  planPrice: {
    ...typography.display,
    color: colors.primary,
    marginTop: spacing.xs,
  },
  planPeriod: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  activeBadge: {
    backgroundColor: colors.successContainer,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  activeBadgeText: {
    ...typography.caption,
    color: colors.onSuccessContainer,
    fontWeight: '600',
  },
  plusBadge: {
    backgroundColor: colors.secondary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  plusBadgeText: {
    ...typography.caption,
    color: colors.onSecondary,
    fontWeight: '600',
  },
  planDescription: {
    ...typography.body,
    color: colors.textSecondary,
  },
  featureList: {
    gap: spacing.sm,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  featureCheck: {
    ...typography.subtitle,
    color: colors.success,
  },
  featureText: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  comparisonCard: {
    gap: spacing.sm,
  },
  comparisonRow: {
    gap: spacing.xs,
    paddingBottom: spacing.sm,
    borderBottomWidth: layout.borderWidthThin,
    borderBottomColor: colors.outlineVariant,
  },
  comparisonLabel: {
    ...typography.label,
    color: colors.textSecondary,
  },
  comparisonValues: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  comparisonValue: {
    ...typography.caption,
    color: colors.text,
    flex: 1,
  },
  plusValue: {
    color: colors.primary,
    fontWeight: '600',
  },
  footnote: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
