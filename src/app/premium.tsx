import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { IconButton } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  Mascot,
  ProBadge,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import {
  FEATURE_COMPARISON_ROWS,
  SUBSCRIPTION_PLANS,
  formatIdr,
  getPaymentMethodLabel,
  getPlanById,
} from '@/data/subscriptionPlans';
import {
  isSubscriptionPro,
  useSubscriptionStore,
} from '@/store/useSubscriptionStore';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';
import type { SubscriptionPlanId } from '@/types';

export default function PremiumScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const subscription = useSubscriptionStore((state) => state.subscription);
  const invoices = useSubscriptionStore((state) => state.invoices);
  const cancelSubscription = useSubscriptionStore(
    (state) => state.cancelSubscription
  );
  const reactivateSubscription = useSubscriptionStore(
    (state) => state.reactivateSubscription
  );
  const resetToFree = useSubscriptionStore((state) => state.resetToFree);

  const isPro = isSubscriptionPro(subscription);
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlanId>(
    subscription.planId ?? 'pro_yearly'
  );
  const selectedPlan = getPlanById(selectedPlanId);
  const activePlan = getPlanById(subscription.planId);

  const handleContinueCheckout = () => {
    router.push({
      pathname: '/checkout',
      params: { planId: selectedPlanId },
    });
  };

  return (
    <ScreenContainer
      scroll
      edges={['top', 'bottom', 'left', 'right']}
      contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        <Text style={[styles.topBarTitle, { color: colors.text }]}>
          Lumi Pro
        </Text>
        <IconButton
          icon="close"
          size={24}
          iconColor={colors.text}
          onPress={() => router.back()}
          accessibilityLabel="Tutup halaman Lumi Pro"
          style={styles.closeButton}
        />
      </View>

      <LinearGradient
        colors={colors.proGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}>
        <Mascot size="lg" mood="proud" proCrown animated />
        <View style={styles.heroBadgeRow}>
          <ProBadge label="PROTOTYPE LANGGANAN" size="md" />
        </View>
        <Text style={styles.heroTitle}>
          {isPro
            ? 'Kamu Sudah Menjadi Anggota Lumi Pro'
            : 'Belajar Lebih Dalam Bersama Lumi Pro'}
        </Text>
        <Text style={styles.heroSubtitle}>
          {isPro
            ? 'Semua sesi tanpa batas, multi-PDF, 4 gaya Lumi, dan analitik mendalam aktif di akunmu.'
            : 'Buka sesi mengajar tanpa batas, lampiran hingga 10 PDF, 4 gaya persona Lumi, dan analitik belajar lengkap.'}
        </Text>
      </LinearGradient>

      {isPro ? (
        <AppCard variant="pro" style={styles.activeCard}>
          <View style={styles.activeHeader}>
            <View style={styles.activeTitleWrap}>
              <Text style={[styles.activePlanName, { color: colors.text }]}>
                {activePlan.name}
              </Text>
              <Text
                style={[
                  styles.activeMeta,
                  { color: colors.onProContainer },
                ]}>
                Metode: {getPaymentMethodLabel(subscription.paymentMethod)}
              </Text>
            </View>
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: subscription.cancelAtPeriodEnd
                    ? colors.warningContainer
                    : colors.successContainer,
                },
              ]}>
              <Text
                style={[
                  styles.statusText,
                  {
                    color: subscription.cancelAtPeriodEnd
                      ? colors.warning
                      : colors.onSuccessContainer,
                  },
                ]}>
                {subscription.cancelAtPeriodEnd
                  ? 'Berakhir di Akhir Periode'
                  : 'Aktif'}
              </Text>
            </View>
          </View>

          {subscription.currentPeriodEnd ? (
            <Text style={[styles.periodText, { color: colors.text }]}>
              {subscription.cancelAtPeriodEnd
                ? 'Akses Pro aktif hingga: '
                : 'Perpanjangan simulasi berikutnya: '}
              {new Date(subscription.currentPeriodEnd).toLocaleDateString(
                'id-ID',
                {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                }
              )}
            </Text>
          ) : null}

          <View style={styles.activeActions}>
            {subscription.cancelAtPeriodEnd ? (
              <AppButton
                label="Aktifkan Kembali Langganan"
                icon="refresh"
                onPress={reactivateSubscription}
              />
            ) : (
              <AppButton
                label="Batalkan Perpanjangan Otomatis"
                variant="outline"
                icon="calendar-remove-outline"
                onPress={cancelSubscription}
              />
            )}
            <AppButton
              label="Mode Demo: Reset ke Paket Gratis"
              variant="ghost"
              icon="restore"
              onPress={resetToFree}
            />
          </View>
        </AppCard>
      ) : null}

      <SectionHeader
        title={isPro ? 'Ganti atau Perpanjang Paket' : 'Pilih Paket Lumi Pro'}
        subtitle="Simulasi pembayaran lokal (QRIS, E-Wallet, Kartu)"
      />

      <View style={styles.planList}>
        {SUBSCRIPTION_PLANS.map((plan) => {
          const selected = selectedPlanId === plan.id;
          return (
            <Pressable
              key={plan.id}
              onPress={() => setSelectedPlanId(plan.id)}
              accessibilityRole="button"
              accessibilityLabel={plan.name}
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.planCard,
                {
                  backgroundColor: selected
                    ? colors.primaryContainer
                    : colors.surface,
                  borderColor: selected ? colors.primary : colors.outline,
                  borderWidth: selected
                    ? layout.borderWidthMedium
                    : layout.borderWidthThin,
                },
                pressed && styles.pressed,
              ]}>
              <View style={styles.planHeader}>
                <View style={styles.planTitleRow}>
                  <Text
                    style={[
                      styles.planName,
                      {
                        color: selected
                          ? colors.onPrimaryContainer
                          : colors.text,
                      },
                    ]}>
                    {plan.name}
                  </Text>
                  {plan.badge ? (
                    <View
                      style={[
                        styles.saveBadge,
                        { backgroundColor: colors.proAccent },
                      ]}>
                      <Text style={styles.saveBadgeText}>{plan.badge}</Text>
                    </View>
                  ) : null}
                </View>
                <MaterialCommunityIcons
                  name={
                    selected
                      ? 'radiobox-marked'
                      : 'radiobox-blank'
                  }
                  size={22}
                  color={selected ? colors.primary : colors.textMuted}
                />
              </View>

              <Text
                style={[
                  styles.planPrice,
                  { color: selected ? colors.primary : colors.text },
                ]}>
                {formatIdr(plan.priceIdr)}
                <Text
                  style={[
                    styles.planInterval,
                    { color: colors.textSecondary },
                  ]}>
                  {plan.interval === 'year' ? ' / tahun' : ' / bulan'}
                </Text>
              </Text>

              {plan.savingsPercent > 0 ? (
                <Text
                  style={[styles.planSubPrice, { color: colors.success }]}>
                  Setara {formatIdr(plan.monthlyEquivalentIdr)}/bulan • Hemat{' '}
                  {plan.savingsPercent}%
                </Text>
              ) : (
                <Text
                  style={[
                    styles.planSubPrice,
                    { color: colors.textSecondary },
                  ]}>
                  {plan.tagline}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      <AppButton
        label={
          isPro
            ? `Simulasikan Pindah ke ${selectedPlan.name}`
            : `Lanjut ke Pembayaran • ${formatIdr(selectedPlan.priceIdr)}`
        }
        variant="pro"
        icon="crown-outline"
        onPress={handleContinueCheckout}
      />

      <SectionHeader
        title="Perbandingan Fitur"
        subtitle="Semua fitur inti belajar mengajar tetap tersedia gratis"
      />
      <AppCard style={styles.tableCard}>
        <View
          style={[
            styles.tableHeader,
            { borderBottomColor: colors.outlineVariant },
          ]}>
          <Text style={[styles.colFeature, { color: colors.textSecondary }]}>
            Fitur
          </Text>
          <Text style={[styles.colTier, { color: colors.textSecondary }]}>
            Gratis
          </Text>
          <Text style={[styles.colTier, { color: colors.proAccent }]}>Pro</Text>
        </View>
        {FEATURE_COMPARISON_ROWS.map((row, idx) => (
          <View
            key={row.label}
            style={[
              styles.tableRow,
              idx < FEATURE_COMPARISON_ROWS.length - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.outlineVariant,
              },
            ]}>
            <Text style={[styles.colFeature, { color: colors.text }]}>
              {row.label}
            </Text>
            <Text style={[styles.colTier, { color: colors.textSecondary }]}>
              {row.freeValue}
            </Text>
            <Text
              style={[
                styles.colTier,
                styles.proCellText,
                { color: colors.primary },
              ]}>
              {row.proValue}
            </Text>
          </View>
        ))}
      </AppCard>

      {invoices.length > 0 ? (
        <>
          <SectionHeader
            title="Riwayat Simulasi Pembayaran"
            subtitle="Tersimpan lokal sebagai prototype riwayat transaksi"
          />
          <AppCard style={styles.invoiceCard}>
            {invoices.slice(0, 6).map((inv, index) => {
              const plan = getPlanById(inv.planId);
              const isPaid = inv.status === 'paid';
              return (
                <View
                  key={inv.id}
                  style={[
                    styles.invoiceRow,
                    index < Math.min(invoices.length, 6) - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: colors.outlineVariant,
                    },
                  ]}>
                  <View style={styles.invoiceInfo}>
                    <Text style={[styles.invoiceTitle, { color: colors.text }]}>
                      {plan.name}
                    </Text>
                    <Text
                      style={[
                        styles.invoiceMeta,
                        { color: colors.textSecondary },
                      ]}>
                      {inv.referenceCode} •{' '}
                      {getPaymentMethodLabel(inv.paymentMethod)} •{' '}
                      {new Date(inv.createdAt).toLocaleDateString('id-ID')}
                    </Text>
                  </View>
                  <View style={styles.invoiceRight}>
                    <Text
                      style={[styles.invoiceAmount, { color: colors.text }]}>
                      {formatIdr(inv.amountIdr)}
                    </Text>
                    <View
                      style={[
                        styles.invoicePill,
                        {
                          backgroundColor: isPaid
                            ? colors.successContainer
                            : colors.errorContainer,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.invoicePillText,
                          {
                            color: isPaid
                              ? colors.onSuccessContainer
                              : colors.error,
                          },
                        ]}>
                        {isPaid ? 'Lunas' : 'Gagal'}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </AppCard>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBarTitle: {
    ...typography.headline,
  },
  closeButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    margin: 0,
  },
  heroCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
  heroBadgeRow: {
    marginTop: spacing.xs,
  },
  heroTitle: {
    ...typography.headline,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  heroSubtitle: {
    ...typography.body,
    color: 'rgba(255, 255, 255, 0.92)',
    textAlign: 'center',
  },
  activeCard: {
    gap: spacing.sm,
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  activeTitleWrap: {
    flex: 1,
    gap: 2,
  },
  activePlanName: {
    ...typography.title,
  },
  activeMeta: {
    ...typography.caption,
    fontWeight: '600',
  },
  statusPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  statusText: {
    ...typography.label,
    fontSize: 12,
  },
  periodText: {
    ...typography.body,
  },
  activeActions: {
    gap: spacing.xs,
    marginTop: spacing.xs / 2,
  },
  planList: {
    gap: spacing.sm,
  },
  planCard: {
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  pressed: {
    opacity: 0.92,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  planTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
    flex: 1,
  },
  planName: {
    ...typography.title,
  },
  saveBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  saveBadgeText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  planPrice: {
    ...typography.headline,
  },
  planInterval: {
    ...typography.body,
    fontWeight: '400',
  },
  planSubPrice: {
    ...typography.caption,
    fontWeight: '600',
  },
  tableCard: {
    gap: spacing.xs,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs + 2,
  },
  colFeature: {
    ...typography.caption,
    flex: 1.6,
    fontWeight: '600',
  },
  colTier: {
    ...typography.caption,
    flex: 1,
    textAlign: 'right',
  },
  proCellText: {
    fontWeight: '700',
  },
  invoiceCard: {
    gap: spacing.xs,
  },
  invoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  invoiceInfo: {
    flex: 1,
    gap: 2,
  },
  invoiceTitle: {
    ...typography.subtitle,
  },
  invoiceMeta: {
    ...typography.caption,
  },
  invoiceRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  invoiceAmount: {
    ...typography.label,
  },
  invoicePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  invoicePillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
  },
});
