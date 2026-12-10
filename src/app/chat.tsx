import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Dialog, IconButton, Portal, TextInput } from 'react-native-paper';
import {
  AppButton,
  ErrorState,
  Mascot,
  ScreenContainer,
} from '@/components/ui';
import { AssessmentService, StudentService } from '@/services';
import { useLearningStore } from '@/store/useLearningStore';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { ChatMessage } from '@/types';
import { createId } from '@/utils/id';
import { MAX_CHAT_MESSAGE_LENGTH } from '@/utils/validationLimits';

export default function TeachingChatScreen() {
  const router = useRouter();
  const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const session = useLearningStore((state) =>
    state.sessions.find((s) => s.id === sessionId)
  );
  const isStudentTyping = useLearningStore((state) => state.isStudentTyping);
  const addMessage = useLearningStore((state) => state.addMessage);
  const setStudentTyping = useLearningStore((state) => state.setStudentTyping);
  const completeSession = useLearningStore((state) => state.completeSession);
  const syncSession = useLearningStore((state) => state.syncSession);

  const [inputText, setInputText] = useState('');
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    const currentSession = useLearningStore
      .getState()
      .sessions.find((item) => item.id === sessionId);
    if (!currentSession || currentSession.messages.length > 0) {
      return;
    }

    let cancelled = false;
    setStudentTyping(true);

    StudentService.reply(currentSession, [], setChatError)
      .then((reply) => {
        if (cancelled) return;
        addMessage(currentSession.id, {
          id: createId('msg'),
          sender: 'student',
          text: reply.text,
          replyType: reply.replyType,
          createdAt: new Date().toISOString(),
        });
        void syncSession(currentSession.id).catch(() => undefined);
      })
      .catch(() => {
        if (!cancelled) {
          setChatError('Lumi belum merespons. Coba kirim pesan atau ulangi.');
        }
      })
      .finally(() => {
        if (!cancelled) setStudentTyping(false);
      });

    return () => {
      cancelled = true;
      setStudentTyping(false);
    };
  }, [sessionId, addMessage, setStudentTyping, syncSession]);

  useEffect(() => {
    if (session && session.messages.length > 0) {
      listRef.current?.scrollToEnd({ animated: true });
    }
  }, [session?.messages.length, isStudentTyping, session]);

  if (!session) {
    return (
      <ScreenContainer edges={['top', 'bottom', 'left', 'right']}>
        <ErrorState
          title="Sesi tidak ditemukan"
          message="Sesi belajar yang kamu cari tidak tersedia."
          retryLabel="Kembali ke Beranda"
          onRetry={() => router.replace('/(tabs)')}
        />
      </ScreenContainer>
    );
  }

  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (trimmed.length > MAX_CHAT_MESSAGE_LENGTH) {
      setChatError(
        `Pesan maksimal ${MAX_CHAT_MESSAGE_LENGTH} karakter. Persingkat penjelasan sebelum mengirim.`
      );
      return;
    }
    if (!trimmed || isStudentTyping) return;

    const userMessage: ChatMessage = {
      id: createId('msg'),
      sender: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    const updatedMessages = [...session.messages, userMessage];
    addMessage(session.id, userMessage);
    void syncSession(session.id).catch(() => undefined);
    setInputText('');
    setChatError(null);
    setStudentTyping(true);

    try {
      const reply = await StudentService.reply(
        session,
        updatedMessages,
        setChatError
      );
      addMessage(session.id, {
        id: createId('msg'),
        sender: 'student',
        text: reply.text,
        replyType: reply.replyType,
        createdAt: new Date().toISOString(),
      });
      void syncSession(session.id).catch(() => undefined);
    } catch {
      setChatError('Gagal mendapatkan balasan Lumi. Coba kirim ulang.');
    } finally {
      setStudentTyping(false);
    }
  };

  const handleConfirmEnd = async () => {
    setIsEnding(true);
    setChatError(null);
    try {
      const assessment = await AssessmentService.evaluate(
        session,
        session.messages,
        setChatError
      );
      completeSession(session.id, assessment);
      await syncSession(session.id);
      setConfirmVisible(false);
      router.replace({
        pathname: '/assessment',
        params: { sessionId: session.id },
      });
    } catch {
      setConfirmVisible(false);
      setChatError('Gagal membuat penilaian. Coba akhiri sesi sekali lagi.');
    } finally {
      setIsEnding(false);
    }
  };

  return (
    <ScreenContainer edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.header}>
        <IconButton
          icon="arrow-left"
          size={24}
          onPress={() => router.back()}
          accessibilityLabel="Kembali"
          style={styles.backButton}
        />
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {session.topic}
          </Text>
          <Text style={styles.headerSubtitle}>
            Mengajar Lumi • {session.difficulty}
          </Text>
        </View>
        <Pressable
          onPress={() => setConfirmVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Akhiri sesi belajar"
          style={styles.endButton}>
          <Text style={styles.endButtonText}>Akhiri</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={0}>
        <FlatList
          ref={listRef}
          data={session.messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.chatList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onLayout={() => listRef.current?.scrollToEnd({ animated: true })}
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: true })
          }
          ListFooterComponent={
            isStudentTyping ? (
              <View style={styles.typingRow}>
                <Mascot size="sm" />
                <View style={styles.typingBubble}>
                  <Text style={styles.typingText}>Lumi sedang berpikir...</Text>
                </View>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => {
            const isUser = item.sender === 'user';
            return (
              <View
                style={[
                  styles.messageRow,
                  isUser ? styles.userRow : styles.studentRow,
                ]}>
                {!isUser ? <Mascot size="sm" /> : null}
                <View
                  style={[
                    styles.bubble,
                    isUser ? styles.userBubble : styles.studentBubble,
                  ]}>
                  {!isUser ? (
                    <Text style={styles.senderLabel}>Lumi</Text>
                  ) : null}
                  <Text
                    style={[
                      styles.messageText,
                      isUser ? styles.userText : styles.studentText,
                    ]}>
                    {item.text}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        {chatError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{chatError}</Text>
            <Pressable
              onPress={() => setChatError(null)}
              accessibilityRole="button"
              style={styles.dismissButton}>
              <Text style={styles.dismissText}>Tutup</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.inputBar}>
          <TextInput
            mode="outlined"
            placeholder="Jelaskan dengan bahasamu sendiri..."
            value={inputText}
            onChangeText={setInputText}
            maxLength={MAX_CHAT_MESSAGE_LENGTH}
            multiline
            textAlignVertical="top"
            style={styles.input}
            outlineColor={colors.outline}
            activeOutlineColor={colors.primary}
            contentStyle={styles.inputContent}
          />
          <IconButton
            icon="send"
            mode="contained"
            containerColor={colors.primary}
            iconColor={colors.onPrimary}
            size={22}
            disabled={!inputText.trim() || isStudentTyping}
            onPress={handleSend}
            accessibilityLabel="Kirim penjelasan"
            style={styles.sendButton}
          />
        </View>
      </KeyboardAvoidingView>

      <Portal>
        <Dialog
          visible={confirmVisible}
          onDismiss={() => setConfirmVisible(false)}>
          <Dialog.Title>Akhiri sesi mengajar?</Dialog.Title>
          <Dialog.Content>
            <Text style={styles.dialogBody}>
              Lumi akan merangkum sesi ini dan membuat penilaian atas
              penjelasanmu.
            </Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.dialogActions}>
            <AppButton
              label="Akhiri & Nilai"
              loading={isEnding}
              onPress={handleConfirmEnd}
            />
            <AppButton
              label="Lanjut Mengajar"
              variant="outline"
              onPress={() => setConfirmVisible(false)}
              disabled={isEnding}
            />
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: layout.borderWidthThin,
    borderBottomColor: colors.outlineVariant,
    backgroundColor: colors.surface,
  },
  backButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    margin: 0,
  },
  headerInfo: {
    flex: 1,
    gap: spacing.xs / 2,
  },
  headerTitle: {
    ...typography.subtitle,
    color: colors.text,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  endButton: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: layout.borderWidthThin,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  endButtonText: {
    ...typography.label,
    color: colors.primary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.errorContainer,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  errorBannerText: {
    ...typography.caption,
    color: colors.error,
    flex: 1,
  },
  dismissButton: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  dismissText: {
    ...typography.label,
    color: colors.error,
  },
  dialogActions: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  chatList: {
    padding: spacing.md,
    gap: spacing.sm,
    flexGrow: 1,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  userRow: {
    justifyContent: 'flex-end',
  },
  studentRow: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    gap: spacing.xs / 2,
  },
  userBubble: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: radius.sm / 2,
  },
  studentBubble: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidthThin,
    borderColor: colors.outlineVariant,
    borderBottomLeftRadius: radius.sm / 2,
  },
  senderLabel: {
    ...typography.label,
    color: colors.primary,
  },
  messageText: {
    ...typography.body,
  },
  userText: {
    color: colors.onPrimary,
  },
  studentText: {
    color: colors.text,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  typingBubble: {
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },
  typingText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
    padding: spacing.sm,
    borderTopWidth: layout.borderWidthThin,
    borderTopColor: colors.outlineVariant,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    maxHeight: spacing.xxl * 2.5,
  },
  inputContent: {
    minHeight: layout.minTouchTarget,
  },
  sendButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    margin: 0,
  },
  dialogBody: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
