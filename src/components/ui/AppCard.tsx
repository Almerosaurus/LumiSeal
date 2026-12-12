import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { elevation, layout, radius, spacing, useAppTheme } from '@/theme';

type AppCardVariant = 'default' | 'elevated' | 'tinted' | 'pro';

interface AppCardProps {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  variant?: AppCardVariant;
}

export function AppCard({
  children,
  onPress,
  style,
  padded = true,
  variant = 'default',
}: AppCardProps) {
  const { colors, isDark } = useAppTheme();

  const variantStyle: ViewStyle =
    variant === 'pro'
      ? {
          backgroundColor: colors.proContainer,
          borderColor: colors.proAccent,
          borderWidth: layout.borderWidthMedium,
        }
      : variant === 'tinted'
        ? {
            backgroundColor: colors.surfaceVariant,
            borderColor: colors.outlineVariant,
          }
        : variant === 'elevated'
          ? {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.outlineVariant,
              elevation: isDark ? elevation.none : elevation.md,
              shadowOpacity: isDark ? 0.25 : 0.1,
            }
          : {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
              elevation: isDark ? elevation.none : elevation.sm,
              shadowOpacity: isDark ? 0.2 : 0.06,
            };

  const baseStyle: StyleProp<ViewStyle> = [
    styles.card,
    { shadowColor: colors.shadow },
    variantStyle,
    padded && styles.padded,
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [
          baseStyle,
          pressed && {
            backgroundColor: colors.surfaceVariant,
            transform: [{ scale: 0.99 }],
          },
        ]}>
        {children}
      </Pressable>
    );
  }

  return <View style={baseStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: layout.borderWidthThin,
    shadowRadius: spacing.xs,
    shadowOffset: { width: 0, height: spacing.xs / 2 },
  },
  padded: {
    padding: spacing.md,
  },
});
