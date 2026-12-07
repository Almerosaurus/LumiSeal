import { StyleSheet, Text } from 'react-native';
import { AppButton } from './AppButton';
import { AppCard } from './AppCard';
import { colors, spacing, typography } from '@/theme';

interface SyncNoticeProps {
  message?: string | null;
  pendingCount?: number;
  isSyncing?: boolean;
  onRetry?: () => void;
}

export function SyncNotice({
  message,
  pendingCount = 0,
  isSyncing = false,
  onRetry,
}: SyncNoticeProps) {
  if (!message && pendingCount === 0) return null;

  return (
    <AppCard style={styles.card}>
      <Text style={styles.text}>
        {message ??
          `${pendingCount} sesi menunggu sinkronisasi. Perubahan tetap aman di perangkat.`}
      </Text>
      {onRetry ? (
        <AppButton
          label="Coba Sinkronkan"
          variant="outline"
          loading={isSyncing}
          disabled={isSyncing}
          onPress={onRetry}
        />
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    backgroundColor: colors.warningContainer,
    borderColor: colors.warningContainer,
  },
  text: {
    ...typography.caption,
    color: colors.text,
  },
});
