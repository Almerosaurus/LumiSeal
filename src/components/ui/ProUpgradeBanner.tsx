import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';
import { ProBadge } from './ProBadge';

interface ProUpgradeBannerProps {
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  onPress: () => void;
}

export function ProUpgradeBanner({
  title = 'Upgrade ke Lumi Pro',
  subtitle = 'Sesi tanpa batas, hingga 10 PDF, 4 gaya Lumi, dan analitik mendalam.',
  ctaLabel = 'Lihat Paket',
  onPress,
}: ProUpgradeBannerProps) {
  const { colors } = useAppTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.wrapper, pressed && styles.pressed]}>
      <LinearGradient
        colors={colors.proGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}>
        <View style={styles.topRow}>
          <ProBadge label="LUMI PRO" size="sm" />
          <MaterialCommunityIcons
            name="chevron-right"
            size={20}
            color="#FFFFFF"
          />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <View style={styles.ctaPill}>
          <Text style={styles.ctaText}>{ctaLabel}</Text>
          <MaterialCommunityIcons name="arrow-right" size={16} color="#78350F" />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.92,
  },
  gradient: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.title,
    color: '#FFFFFF',
    marginTop: spacing.xs / 2,
  },
  subtitle: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.92)',
  },
  ctaPill: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    minHeight: layout.minTouchTarget - 12,
    backgroundColor: '#FEF3C7',
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  ctaText: {
    ...typography.label,
    color: '#78350F',
  },
});
