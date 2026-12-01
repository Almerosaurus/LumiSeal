import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, elevation, layout, radius, spacing } from '@/theme';

interface AppCardProps {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}

export function AppCard({
  children,
  onPress,
  style,
  padded = true,
}: AppCardProps) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          padded && styles.padded,
          pressed && styles.pressed,
          style,
        ]}>
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, padded && styles.padded, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: layout.borderWidthThin,
    borderColor: colors.outlineVariant,
    elevation: elevation.sm,
    shadowColor: colors.shadow,
    shadowOpacity: 0.06,
    shadowRadius: spacing.xs,
    shadowOffset: { width: 0, height: spacing.xs / 2 },
  },
  padded: {
    padding: spacing.md,
  },
  pressed: {
    backgroundColor: colors.surfaceVariant,
  },
});
