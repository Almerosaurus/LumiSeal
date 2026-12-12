import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { radius, spacing, typography, useAppTheme } from '@/theme';

interface ProBadgeProps {
  label?: string;
  size?: 'sm' | 'md';
}

export function ProBadge({ label = 'PRO', size = 'sm' }: ProBadgeProps) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.badge,
        size === 'md' && styles.badgeMd,
        {
          backgroundColor: colors.proContainer,
          borderColor: colors.proAccent,
        },
      ]}>
      <MaterialCommunityIcons
        name="crown"
        size={size === 'md' ? 15 : 12}
        color={colors.proAccent}
      />
      <Text
        style={[
          styles.label,
          size === 'md' && styles.labelMd,
          { color: colors.onProContainer },
        ]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  badgeMd: {
    paddingHorizontal: spacing.md - 4,
    paddingVertical: 5,
  },
  label: {
    ...typography.caption,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  labelMd: {
    fontSize: 12,
    lineHeight: 16,
  },
});
