import type {
  LumiPersonaStyle,
  PaymentMethod,
  SubscriptionPlanDefinition,
  SubscriptionPlanId,
} from '@/types';

export const FREE_MONTHLY_SESSION_LIMIT = 5;
export const FREE_MAX_PDFS_PER_SESSION = 1;
export const PRO_MAX_PDFS_PER_SESSION = 10;

export const SUBSCRIPTION_PLANS: SubscriptionPlanDefinition[] = [
  {
    id: 'pro_yearly',
    name: 'Lumi Pro Tahunan',
    tagline: 'Untuk pelajar konsisten yang ingin belajar tanpa batas sepanjang tahun',
    interval: 'year',
    durationDays: 365,
    priceIdr: 249000,
    monthlyEquivalentIdr: 20750,
    savingsPercent: 28,
    badge: 'Paling Hemat',
    features: [
      'Sesi belajar tanpa batas setiap bulan',
      'Lampirkan hingga 10 PDF per sesi',
      '4 gaya persona Lumi (Penasaran, Sokratis, Suportif, Tantangan Ujian)',
      'Analitik mendalam 4 dimensi & pelacak konsistensi 14 hari',
      'Bagikan ringkasan hasil penilaian terformat',
      'Lencana Lumi Pro & mahkota emas pada maskot',
    ],
  },
  {
    id: 'pro_monthly',
    name: 'Lumi Pro Bulanan',
    tagline: 'Fleksibel per bulan untuk persiapan ujian atau topik intensif',
    interval: 'month',
    durationDays: 30,
    priceIdr: 29000,
    monthlyEquivalentIdr: 29000,
    savingsPercent: 0,
    features: [
      'Sesi belajar tanpa batas setiap bulan',
      'Lampirkan hingga 10 PDF per sesi',
      '4 gaya persona Lumi',
      'Analitik mendalam & bagikan ringkasan penilaian',
      'Lencana Lumi Pro & mahkota emas pada maskot',
    ],
  },
];

export interface FeatureComparisonRow {
  label: string;
  freeValue: string;
  proValue: string;
}

export const FEATURE_COMPARISON_ROWS: FeatureComparisonRow[] = [
  {
    label: 'Sesi belajar / bulan',
    freeValue: `${FREE_MONTHLY_SESSION_LIMIT} sesi`,
    proValue: 'Tanpa batas',
  },
  {
    label: 'Lampiran PDF / sesi',
    freeValue: `${FREE_MAX_PDFS_PER_SESSION} PDF`,
    proValue: `Hingga ${PRO_MAX_PDFS_PER_SESSION} PDF`,
  },
  {
    label: 'Gaya mengajar Lumi',
    freeValue: 'Penasaran',
    proValue: '4 gaya lengkap',
  },
  {
    label: 'Analitik 4 dimensi & streak',
    freeValue: 'Dasar',
    proValue: 'Lengkap + Drill-down',
  },
  {
    label: 'Bagikan ringkasan penilaian',
    freeValue: '—',
    proValue: 'Tersedia',
  },
  {
    label: 'Lencana & mahkota Lumi',
    freeValue: '—',
    proValue: 'PRO',
  },
];

export interface PaymentMethodOption {
  id: PaymentMethod;
  label: string;
  subtitle: string;
  icon: string;
  group: 'qris' | 'ewallet' | 'card';
}

export const PAYMENT_METHOD_OPTIONS: PaymentMethodOption[] = [
  {
    id: 'qris',
    label: 'QRIS',
    subtitle: 'Instan dari semua e-wallet & m-banking',
    icon: 'qrcode-scan',
    group: 'qris',
  },
  {
    id: 'ewallet_gopay',
    label: 'GoPay',
    subtitle: 'Konfirmasi cepat via aplikasi GoPay / Gojek',
    icon: 'wallet-outline',
    group: 'ewallet',
  },
  {
    id: 'ewallet_ovo',
    label: 'OVO',
    subtitle: 'Notifikasi pembayaran langsung ke OVO',
    icon: 'wallet-outline',
    group: 'ewallet',
  },
  {
    id: 'ewallet_dana',
    label: 'DANA',
    subtitle: 'Bayar praktis dengan saldo DANA',
    icon: 'wallet-outline',
    group: 'ewallet',
  },
  {
    id: 'card',
    label: 'Kartu Debit / Kredit',
    subtitle: 'Simulasi Visa / Mastercard',
    icon: 'credit-card-outline',
    group: 'card',
  },
];

export interface LumiPersonaOption {
  id: LumiPersonaStyle;
  label: string;
  description: string;
  icon: string;
  proOnly: boolean;
}

export const LUMI_PERSONA_OPTIONS: LumiPersonaOption[] = [
  {
    id: 'curious',
    label: 'Penasaran',
    description: 'Bertanya polos langkah demi langkah dari dasar.',
    icon: 'emoticon-excited-outline',
    proOnly: false,
  },
  {
    id: 'socratic',
    label: 'Sokratis',
    description: 'Menguji alasan di balik sebab-akibat dan asumsi.',
    icon: 'head-question-outline',
    proOnly: true,
  },
  {
    id: 'supportive',
    label: 'Suportif',
    description: 'Hangat dan memberi dorongan saat merangkai analogi.',
    icon: 'hand-heart-outline',
    proOnly: true,
  },
  {
    id: 'exam-prep',
    label: 'Tantangan Ujian',
    description: 'Menanyakan kasus pengecualian & pertanyaan kritis.',
    icon: 'lightning-bolt-outline',
    proOnly: true,
  },
];

export function formatIdr(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function getPlanById(
  planId: SubscriptionPlanId | string | undefined | null
): SubscriptionPlanDefinition {
  return (
    SUBSCRIPTION_PLANS.find((plan) => plan.id === planId) ?? SUBSCRIPTION_PLANS[0]
  );
}

export function getPaymentMethodLabel(method: PaymentMethod | null): string {
  if (!method) return '-';
  return PAYMENT_METHOD_OPTIONS.find((item) => item.id === method)?.label ?? method;
}
