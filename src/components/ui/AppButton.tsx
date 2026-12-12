import type { ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button } from 'react-native-paper';
import { layout, radius, typography, useAppTheme } from '@/theme';

type AppButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'danger'
  | 'pro'
  | 'ghost';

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
  const { colors } = useAppTheme();

  const mode =
    variant === 'outline'
      ? 'outlined'
      : variant === 'ghost'
        ? 'text'
        : 'contained';

  const buttonColor =
    variant === 'secondary'
      ? colors.secondary
      : variant === 'danger'
        ? colors.error
        : variant === 'pro'
          ? colors.proAccent
          : variant === 'outline'
            ? colors.surface
            : variant === 'ghost'
              ? 'transparent'
              : colors.primary;

  const textColor =
    variant === 'outline' || variant === 'ghost'
      ? colors.primary
      : variant === 'pro'
        ? '#FFFFFF'
        : colors.onPrimary;

  const handlePress = () => {
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        () => undefined
      );
    }
    onPress();
  };

  return (
    <Button
      mode={mode}
      onPress={handlePress}
      disabled={disabled || loading}
      loading={loading}
      icon={icon}
      buttonColor={buttonColor}
      textColor={textColor}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.button,
        variant === 'outline' && {
          borderColor: colors.primary,
          borderWidth: layout.borderWidthMedium,
        },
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
  content: {
    minHeight: layout.minTouchTarget,
  },
  label: {
    ...typography.subtitle,
  },
});
