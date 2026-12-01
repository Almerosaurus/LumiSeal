import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Button } from 'react-native-paper';
import { colors, layout, radius, typography } from '@/theme';

type AppButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  style,
  accessibilityLabel,
}: AppButtonProps) {
  const mode = variant === 'outline' ? 'outlined' : 'contained';
  const buttonColor =
    variant === 'secondary'
      ? colors.secondary
      : variant === 'danger'
        ? colors.error
        : variant === 'outline'
          ? colors.surface
          : colors.primary;

  const textColor = variant === 'outline' ? colors.primary : colors.onPrimary;

  return (
    <Button
      mode={mode}
      onPress={onPress}
      disabled={disabled || loading}
      loading={loading}
      icon={icon}
      buttonColor={buttonColor}
      textColor={textColor}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.button,
        variant === 'outline' && styles.outlineBorder,
        style,
      ]}
      contentStyle={styles.content}
      labelStyle={styles.label}>
      {label as ReactNode}
    </Button>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.md,
  },
  outlineBorder: {
    borderColor: colors.primary,
    borderWidth: layout.borderWidthMedium,
  },
  content: {
    minHeight: layout.minTouchTarget,
  },
  label: {
    ...typography.subtitle,
  },
});
