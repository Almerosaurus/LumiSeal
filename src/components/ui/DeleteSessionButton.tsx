import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLearningStore } from '@/store/useLearningStore';
import { layout, useAppTheme } from '@/theme';

interface DeleteSessionButtonProps {
  sessionId: string;
  topic: string;
}

export function DeleteSessionButton({
  sessionId,
  topic,
}: DeleteSessionButtonProps) {
  const { colors } = useAppTheme();
  const deleteSession = useLearningStore((state) => state.deleteSession);
  const isDeleting = useLearningStore((state) =>
    state.deletingSessionIds.includes(sessionId)
  );

  const confirmDelete = (event: GestureResponderEvent) => {
    event.stopPropagation();
    if (isDeleting) return;

    Alert.alert(
      'Hapus sesi secara permanen?',
      `Sesi "${topic}", seluruh percakapan, dan penilaiannya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus Permanen',
          style: 'destructive',
          onPress: () => {
            void deleteSession(sessionId);
          },
        },
      ]
    );
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Hapus sesi ${topic}`}
      accessibilityState={{ disabled: isDeleting, busy: isDeleting }}
      disabled={isDeleting}
      hitSlop={spacingHitSlop}
      onPress={confirmDelete}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.errorContainer },
        pressed && styles.pressed,
      ]}>
      {isDeleting ? (
        <ActivityIndicator size="small" color={colors.error} />
      ) : (
        <MaterialCommunityIcons
          name="trash-can-outline"
          size={20}
          color={colors.error}
        />
      )}
    </Pressable>
  );
}

const spacingHitSlop = 8;

const styles = StyleSheet.create({
  button: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: layout.minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
