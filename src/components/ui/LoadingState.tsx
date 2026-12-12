import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { spacing, typography, useAppTheme } from '@/theme';
import { Mascot } from './Mascot';

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({
  message = 'Sedang menyiapkan...',
}: LoadingStateProps) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.container}>
      <Mascot size="md" mood="thinking" animated />
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.text, { color: colors.textSecondary }]}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  text: {
    ...typography.body,
    textAlign: 'center',
  },
});
