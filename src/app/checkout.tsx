import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { IconButton } from 'react-native-paper';
import Svg, { Rect } from 'react-native-svg';
import {
  AppButton,
  AppCard,
  Mascot,
  ProBadge,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import {
  PAYMENT_METHOD_OPTIONS,
  formatIdr,
  getPaymentMethodLabel,
  getPlanById,
} from '@/data/subscriptionPlans';
import { useSubscriptionStore } from '@/store/useSubscriptionStore';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';
import type { PaymentMethod, SubscriptionInvoice } from '@/types';

type CheckoutStep = 'method' | 'pending' | 'success';

const QR_BLOCKS = [
  [0, 0, 28, 28],
  [92, 0, 28, 28],
  [0, 92, 28, 28],
  [36, 8, 8, 8],
  [52, 8, 12, 8],
  [72, 12, 8, 12],
  [36, 24, 16, 8],
  [60, 28, 12, 8],
  [8, 36, 8, 16],
  [24, 44, 12, 8],
  [44, 40, 16, 16],
  [68, 44, 12, 12],
  [88, 36, 12, 16],
  [108, 40, 12, 12],
  [12, 64, 16, 8],
  [36, 60, 12, 16],
  [56, 68, 16, 8],
  [80, 60, 12, 16],
  [104, 64, 16, 8],
  [36, 84, 8, 12],
  [52, 88, 16, 8],
  [76, 84, 12, 12],
  [96, 88, 16, 12],
  [40, 104, 12, 12],
  [64, 100, 16, 16],
  [92, 108, 12, 12],
  [112, 96, 8, 24],
] as const;

export default function CheckoutScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { planId } = useLocalSearchParams<{ planId?: string }>();
  const plan = getPlanById(planId);

  const activatePrototypePlan = useSubscriptionStore(
    (state) => state.activatePrototypePlan
  );
  const recordFailedAttempt = useSubscriptionStore(
    (state) => state.recordFailedAttempt
  );

  const [step, setStep] = useState<CheckoutStep>('method');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('qris');
  const [referenceCode] = useState(
    () =>
      `LUMI-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [completedInvoice, setCompletedInvoice] =
    useState<SubscriptionInvoice | null>(null);

  const handleCreatePayment = () => {
    setSimError(null);
    setStep('pending');
  };

  const handleSimulateSuccess = () => {
    setIsProcessing(true);
    setSimError(null);
    setTimeout(() => {
      const invoice = activatePrototypePlan(plan.id, selectedMethod);
      setCompletedInvoice(invoice);
      setIsProcessing(false);
      setStep('success');
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => undefined);
      }
    }, 350);
  };

  const handleSimulateFailure = () => {
    setIsProcessing(true);
    setTimeout(() => {
      recordFailedAttempt(plan.id, selectedMethod);
      setIsProcessing(false);
      setSimError(
        'Simulasi pembayaran gagal: koneksi penyedia pembayaran terputus. Coba ulangi atau pilih metode lain.'
      );
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error
        ).catch(() => undefined);
      }
    }, 250);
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
          onPress={() => {
            if (step === 'pending') {
              setStep('method');
              setSimError(null);
              return;
            }
            router.back();
          }}
          accessibilityLabel="Kembali"
          style={styles.backButton}
        />
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Pembayaran Prototype
        </Text>
      </View>

      <View
        style={[
          styles.simBanner,
          {
            backgroundColor: colors.warningContainer,
            borderColor: colors.warning,
          },
        ]}>
        <MaterialCommunityIcons
          name="flask-outline"
          size={18}
          color={colors.warning}
        />
        <Text style={[styles.simBannerText, { color: colors.text }]}>
          Mode Prototype — Tidak ada tagihan nyata atau kartu yang didebet.
        </Text>
      </View>

      {step === 'method' ? (
        <>
          <AppCard variant="elevated" style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                Ringkasan Pesanan
              </Text>
              <ProBadge label="PRO" size="sm" />
            </View>
            <Text style={[styles.summaryPlan, { color: colors.text }]}>
              {plan.name}
            </Text>
            <Text
              style={[styles.summaryTagline, { color: colors.textSecondary }]}>
              {plan.tagline}
            </Text>
            <View
              style={[
                styles.divider,
                { backgroundColor: colors.outlineVariant },
              ]}
            />
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: colors.text }]}>
                Total Simulasi
              </Text>
              <Text style={[styles.totalValue, { color: colors.primary }]}>
                {formatIdr(plan.priceIdr)}
              </Text>
            </View>
          </AppCard>

          <SectionHeader
            title="Pilih Metode Pembayaran"
            subtitle="Semua metode berjalan dalam simulasi lokal"
          />

          <View style={styles.methodList}>
            {PAYMENT_METHOD_OPTIONS.map((option) => {
              const active = selectedMethod === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setSelectedMethod(option.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.methodRow,
                    {
                      backgroundColor: active
                        ? colors.primaryContainer
                        : colors.surface,
                      borderColor: active ? colors.primary : colors.outline,
                      borderWidth: active
                        ? layout.borderWidthMedium
                        : layout.borderWidthThin,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <View
                    style={[
                      styles.methodIconWrap,
                      {
                        backgroundColor: active
                          ? colors.primary
                          : colors.surfaceVariant,
                      },
                    ]}>
                    <MaterialCommunityIcons
                      name={option.icon as never}
                      size={22}
                      color={active ? colors.onPrimary : colors.primary}
                    />
                  </View>
                  <View style={styles.methodInfo}>
                    <Text
                      style={[
                        styles.methodName,
                        {
                          color: active
                            ? colors.onPrimaryContainer
                            : colors.text,
                        },
                      ]}>
                      {option.label}
                    </Text>
                    <Text
                      style={[
                        styles.methodSub,
                        {
                          color: active
                            ? colors.onPrimaryContainer
                            : colors.textSecondary,
                        },
                      ]}>
                      {option.subtitle}
                    </Text>
                  </View>
                  <MaterialCommunityIcons
                    name={active ? 'radiobox-marked' : 'radiobox-blank'}
                    size={22}
                    color={active ? colors.primary : colors.textMuted}
                  />
                </Pressable>
              );
            })}
          </View>

          <AppButton
            label={`Lanjut dengan ${getPaymentMethodLabel(selectedMethod)}`}
            icon="shield-check-outline"
            onPress={handleCreatePayment}
          />
        </>
      ) : null}

      {step === 'pending' ? (
        <>
          <AppCard variant="elevated" style={styles.pendingCard}>
            <Text style={[styles.pendingEyebrow, { color: colors.primary }]}>
              Menunggu Konfirmasi Simulasi
            </Text>
            <Text style={[styles.pendingAmount, { color: colors.text }]}>
              {formatIdr(plan.priceIdr)}
            </Text>
            <Text
              style={[
                styles.pendingMeta,
                { color: colors.textSecondary },
              ]}>
              {plan.name} • {getPaymentMethodLabel(selectedMethod)}
            </Text>

            {selectedMethod === 'qris' ? (
              <View style={styles.qrFrame}>
                <Svg width={140} height={140} viewBox="0 0 120 120">
                  <Rect x="0" y="0" width="120" height="120" fill="#FFFFFF" />
                  {QR_BLOCKS.map(([x, y, w, h], idx) => (
                    <Rect
                      key={idx}
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      rx={1.5}
                      fill="#10252B"
                    />
                  ))}
                </Svg>
                <Text style={styles.qrCaption}>QRIS SIMULASI LUMISEAL</Text>
              </View>
            ) : (
              <View
                style={[
                  styles.instructionBox,
                  {
                    backgroundColor: colors.surfaceVariant,
                    borderColor: colors.outlineVariant,
                  },
                ]}>
                <MaterialCommunityIcons
                  name={
                    selectedMethod === 'card'
                      ? 'credit-card-check-outline'
                      : 'cellphone-check'
                  }
                  size={36}
                  color={colors.primary}
                />
                <Text style={[styles.instructionTitle, { color: colors.text }]}>
                  Konfirmasi {getPaymentMethodLabel(selectedMethod)}
                </Text>
                <Text
                  style={[
                    styles.instructionText,
                    { color: colors.textSecondary },
                  ]}>
                  Gunakan tombol simulasi di bawah untuk menguji skenario
                  pembayaran berhasil maupun gagal.
                </Text>
              </View>
            )}

            <View
              style={[
                styles.refBox,
                { backgroundColor: colors.surfaceVariant },
              ]}>
              <Text
                style={[styles.refLabel, { color: colors.textSecondary }]}>
                Kode Referensi
              </Text>
              <Text style={[styles.refValue, { color: colors.text }]}>
                {referenceCode}
              </Text>
            </View>
          </AppCard>

          {simError ? (
            <AppCard
              style={[
                styles.errorCard,
                {
                  backgroundColor: colors.errorContainer,
                  borderColor: colors.error,
                },
              ]}>
              <Text style={[styles.errorText, { color: colors.error }]}>
                {simError}
              </Text>
            </AppCard>
          ) : null}

          <View style={styles.simActions}>
            <AppButton
              label="Simulasikan Pembayaran Berhasil"
              variant="pro"
              icon="check-circle-outline"
              loading={isProcessing}
              disabled={isProcessing}
              onPress={handleSimulateSuccess}
            />
            <AppButton
              label="Simulasikan Pembayaran Gagal"
              variant="outline"
              icon="close-circle-outline"
              disabled={isProcessing}
              onPress={handleSimulateFailure}
            />
          </View>
        </>
      ) : null}

      {step === 'success' ? (
        <>
          <LinearGradient
            colors={colors.heroGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.successHero}>
            <Mascot size="xl" mood="celebrating" proCrown animated />
            <ProBadge label="LUMI PRO AKTIF" size="md" />
            <Text style={styles.successTitle}>
              Pembayaran Simulasi Berhasil!
            </Text>
            <Text style={styles.successSubtitle}>
              Lumi siap menemanimu dengan sesi tanpa batas, hingga 10 PDF, dan
              semua gaya mengajar Pro.
            </Text>
          </LinearGradient>

          <AppCard variant="elevated" style={styles.receiptCard}>
            <Text style={[styles.receiptHeading, { color: colors.text }]}>
              Struk Simulasi
            </Text>
            <View style={styles.receiptRow}>
              <Text
                style={[styles.receiptLabel, { color: colors.textSecondary }]}>
                Paket
              </Text>
              <Text style={[styles.receiptValue, { color: colors.text }]}>
                {plan.name}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text
                style={[styles.receiptLabel, { color: colors.textSecondary }]}>
                Metode
              </Text>
              <Text style={[styles.receiptValue, { color: colors.text }]}>
                {getPaymentMethodLabel(selectedMethod)}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text
                style={[styles.receiptLabel, { color: colors.textSecondary }]}>
                Referensi
              </Text>
              <Text style={[styles.receiptValue, { color: colors.text }]}>
                {completedInvoice?.referenceCode ?? referenceCode}
              </Text>
            </View>
            <View style={styles.receiptRow}>
              <Text
                style={[styles.receiptLabel, { color: colors.textSecondary }]}>
                Total
              </Text>
              <Text style={[styles.receiptValue, { color: colors.primary }]}>
                {formatIdr(plan.priceIdr)}
              </Text>
            </View>
          </AppCard>

          <AppButton
            label="Mulai Nikmati Lumi Pro"
            variant="pro"
            icon="rocket-launch-outline"
            onPress={() => router.replace('/(tabs)')}
          />
        </>
      ) : null}
    </ScreenContainer>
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
    flex: 1,
  },
  simBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  simBannerText: {
    ...typography.caption,
    fontWeight: '600',
    flex: 1,
  },
  summaryCard: {
    gap: spacing.xs,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  summaryPlan: {
    ...typography.title,
  },
  summaryTagline: {
    ...typography.caption,
  },
  divider: {
    height: 1,
    marginVertical: spacing.xs,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    ...typography.subtitle,
  },
  totalValue: {
    ...typography.headline,
  },
  methodList: {
    gap: spacing.sm,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  pressed: {
    opacity: 0.92,
  },
  methodIconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodInfo: {
    flex: 1,
    gap: 2,
  },
  methodName: {
    ...typography.subtitle,
  },
  methodSub: {
    ...typography.caption,
  },
  pendingCard: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  pendingEyebrow: {
    ...typography.label,
  },
  pendingAmount: {
    ...typography.display,
  },
  pendingMeta: {
    ...typography.caption,
  },
  qrFrame: {
    backgroundColor: '#FFFFFF',
    padding: spacing.md,
    borderRadius: radius.lg,
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: '#DFEAEE',
  },
  qrCaption: {
    ...typography.caption,
    color: '#10252B',
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  instructionBox: {
    width: '100%',
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.xs,
  },
  instructionTitle: {
    ...typography.subtitle,
  },
  instructionText: {
    ...typography.caption,
    textAlign: 'center',
  },
  refBox: {
    width: '100%',
    borderRadius: radius.md,
    padding: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  refLabel: {
    ...typography.caption,
  },
  refValue: {
    ...typography.label,
  },
  errorCard: {
    gap: spacing.xs,
  },
  errorText: {
    ...typography.caption,
    fontWeight: '600',
  },
  simActions: {
    gap: spacing.sm,
  },
  successHero: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  successTitle: {
    ...typography.headline,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  successSubtitle: {
    ...typography.body,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
  },
  receiptCard: {
    gap: spacing.sm,
  },
  receiptHeading: {
    ...typography.title,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptLabel: {
    ...typography.body,
  },
  receiptValue: {
    ...typography.subtitle,
  },
});
