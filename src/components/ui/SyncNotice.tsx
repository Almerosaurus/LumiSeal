import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { spacing, typography, useAppTheme } from '@/theme';
import { AppButton } from './AppButton';
import { AppCard } from './AppCard';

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
  const { colors } = useAppTheme();
  if (!message && pendingCount === 0) return null;

  return (
    <AppCard
      style={[
        styles.card,
        {
          backgroundColor: colors.warningContainer,
          borderColor: colors.warning,
        },
      ]}>
      <View style={styles.row}>
        <MaterialCommunityIcons
          name="cloud-sync-outline"
          size={20}
          color={colors.warning}
        />
        <Text style={[styles.text, { color: colors.text }]}>
          {message ??
            `${pendingCount} sesi menunggu sinkronisasi. Perubahan tetap aman di perangkat.`}
        </Text>
      </View>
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
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  text: {
    ...typography.caption,
    flex: 1,
  },
});
