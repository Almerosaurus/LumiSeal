import { StyleSheet, Text, View } from 'react-native';
import { spacing, typography, useAppTheme } from '@/theme';
import { AppButton } from './AppButton';
import { Mascot, type MascotMood } from './Mascot';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onActionPress?: () => void;
  mood?: MascotMood;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onActionPress,
  mood = 'curious',
}: EmptyStateProps) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.container}>
      <Mascot size="md" mood={mood} />
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.description, { color: colors.textSecondary }]}>
        {description}
      </Text>
      {actionLabel && onActionPress ? (
        <AppButton label={actionLabel} onPress={onActionPress} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
    textAlign: 'center',
  },
  description: {
    ...typography.body,
    textAlign: 'center',
  },
});
