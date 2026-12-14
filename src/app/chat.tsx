import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Dialog, IconButton, Portal, TextInput } from 'react-native-paper';
import {
  AppButton,
  ErrorState,
  LoadingState,
  Mascot,
  ScreenContainer,
} from '@/components/ui';
import { LUMI_PERSONA_OPTIONS } from '@/data/subscriptionPlans';
import { AssessmentService, StudentService } from '@/services';
import { useLearningStore } from '@/store/useLearningStore';
import {
  isSubscriptionPro,
  useSubscriptionStore,
} from '@/store/useSubscriptionStore';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';
import type { ChatMessage, ReplyType } from '@/types';
import { createId } from '@/utils/id';
import { MAX_CHAT_MESSAGE_LENGTH } from '@/utils/validationLimits';

const REPLY_TYPE_BADGE: Record<ReplyType, string> = {
  clarify: 'Klarifikasi',
  'probe-deeper': 'Gali Lebih Dalam',
  'ask-example': 'Minta Contoh',
  'check-understanding': 'Cek Pemahaman',
  'wrap-up': 'Penutup',
};

const STARTER_PROMPTS = [
  'Konsep dasarnya adalah...',
  'Contoh nyatanya seperti...',
  'Alasan proses ini terjadi karena...',
];

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TeachingChatScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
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
  const loadSession = useLearningStore((state) => state.loadSession);
  const sessionError = useLearningStore((state) => state.error);
  const subscription = useSubscriptionStore((state) => state.subscription);
  const isPro = isSubscriptionPro(subscription);

  const [inputText, setInputText] = useState('');
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [objectivesExpanded, setObjectivesExpanded] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  useEffect(() => {
    const currentSession = useLearningStore
      .getState()
      .sessions.find((item) => item.id === sessionId);
    if (currentSession && currentSession.detailLoaded !== true) {
      void loadSession(currentSession.id);
      return;
    }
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
  }, [
    sessionId,
    session?.detailLoaded,
    addMessage,
    loadSession,
    setStudentTyping,
    syncSession,
  ]);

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

  if (session.detailLoaded !== true) {
    return (
      <ScreenContainer edges={['top', 'bottom', 'left', 'right']}>
        {sessionError ? (
          <ErrorState
            title="Detail sesi belum termuat"
            message={sessionError}
            onRetry={() => void loadSession(session.id)}
          />
        ) : (
          <LoadingState message="Memuat percakapan sesi..." />
        )}
      </ScreenContainer>
    );
  }

  const personaLabel =
    LUMI_PERSONA_OPTIONS.find((p) => p.id === session.personaStyle)?.label ??
    'Penasaran';
  const hasUserMessages = session.messages.some((m) => m.sender === 'user');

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
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.outlineVariant,
          },
        ]}>
        <IconButton
          icon="arrow-left"
          size={24}
          iconColor={colors.text}
          onPress={() => router.back()}
          accessibilityLabel="Kembali"
          style={styles.backButton}
        />
        <Mascot
          size="sm"
          mood={isStudentTyping ? 'thinking' : 'curious'}
          proCrown={isPro}
        />
        <View style={styles.headerInfo}>
          <Text
            style={[styles.headerTitle, { color: colors.text }]}
            numberOfLines={1}>
            {session.topic}
          </Text>
          <Text
            style={[styles.headerSubtitle, { color: colors.textSecondary }]}
            numberOfLines={1}>
            {session.difficulty} • Gaya {personaLabel}
          </Text>
        </View>
        <Pressable
          onPress={() => setConfirmVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Akhiri sesi belajar"
          style={[
            styles.endButton,
            {
              borderColor: colors.primary,
              backgroundColor: colors.primaryContainer,
            },
          ]}>
          <Text
            style={[
              styles.endButtonText,
              { color: colors.onPrimaryContainer },
            ]}>
            Akhiri
          </Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => setObjectivesExpanded((prev) => !prev)}
        accessibilityRole="button"
        style={[
          styles.objectivesStrip,
          {
            backgroundColor: colors.surfaceVariant,
            borderBottomColor: colors.outlineVariant,
          },
        ]}>
        <View style={styles.objectivesHeader}>
          <MaterialCommunityIcons
            name="target"
            size={15}
            color={colors.primary}
          />
          <Text style={[styles.objectivesLabel, { color: colors.primary }]}>
            Tujuan Belajar
          </Text>
          <MaterialCommunityIcons
            name={objectivesExpanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={colors.textSecondary}
          />
        </View>
        <Text
          style={[styles.objectivesText, { color: colors.textSecondary }]}
          numberOfLines={objectivesExpanded ? undefined : 1}>
          {session.objectives}
        </Text>
      </Pressable>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? spacing.sm : 0}>
        <FlatList
          ref={listRef}
          data={session.messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.chatList}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({ animated: true })
          }
          ListFooterComponent={
            isStudentTyping ? (
              <View style={styles.typingRow}>
                <Mascot size="sm" mood="thinking" proCrown={isPro} />
                <View
                  style={[
                    styles.typingBubble,
                    { backgroundColor: colors.surfaceVariant },
                  ]}>
                  <Text
                    style={[styles.typingText, { color: colors.textSecondary }]}>
                    Lumi sedang berpikir...
                  </Text>
                </View>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => {
            const isUser = item.sender === 'user';
            const badgeLabel = item.replyType
              ? REPLY_TYPE_BADGE[item.replyType]
              : null;
            return (
              <View
                style={[
                  styles.messageRow,
                  isUser ? styles.userRow : styles.studentRow,
                ]}>
                {!isUser ? (
                  <Mascot size="sm" mood="curious" proCrown={isPro} />
                ) : null}
                <View
                  style={[
                    styles.bubble,
                    isUser
                      ? [
                          styles.userBubble,
                          { backgroundColor: colors.primary },
                        ]
                      : [
                          styles.studentBubble,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.outlineVariant,
                          },
                        ],
                  ]}>
                  {!isUser ? (
                    <View style={styles.bubbleHeader}>
                      <Text
                        style={[styles.senderLabel, { color: colors.primary }]}>
                        Lumi
                      </Text>
                      {badgeLabel ? (
                        <View
                          style={[
                            styles.replyTypePill,
                            { backgroundColor: colors.primaryContainer },
                          ]}>
                          <Text
                            style={[
                              styles.replyTypeText,
                              { color: colors.onPrimaryContainer },
                            ]}>
                            {badgeLabel}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                  <Text
                    style={[
                      styles.messageText,
                      { color: isUser ? colors.onPrimary : colors.text },
                    ]}>
                    {item.text}
                  </Text>
                  <Text
                    style={[
                      styles.timestamp,
                      {
                        color: isUser
                          ? 'rgba(255, 255, 255, 0.72)'
                          : colors.textMuted,
                      },
                    ]}>
                    {formatTime(item.createdAt)}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        {!hasUserMessages && !isStudentTyping ? (
          <View style={styles.starterRow}>
            {STARTER_PROMPTS.map((prompt) => (
              <Pressable
                key={prompt}
                onPress={() => setInputText(prompt)}
                accessibilityRole="button"
                style={[
                  styles.starterChip,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.outline,
                  },
                ]}>
                <Text
                  style={[styles.starterText, { color: colors.primary }]}
                  numberOfLines={1}>
                  {prompt}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {chatError ? (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: colors.errorContainer },
            ]}>
            <Text style={[styles.errorBannerText, { color: colors.error }]}>
              {chatError}
            </Text>
            <Pressable
              onPress={() => setChatError(null)}
              accessibilityRole="button"
              style={styles.dismissButton}>
              <Text style={[styles.dismissText, { color: colors.error }]}>
                Tutup
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View
          style={[
            styles.inputBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.outlineVariant,
            },
          ]}>
          <View style={styles.inputColumn}>
            <TextInput
              mode="outlined"
              placeholder="Jelaskan dengan bahasamu sendiri..."
              value={inputText}
              onChangeText={setInputText}
              maxLength={MAX_CHAT_MESSAGE_LENGTH}
              multiline
              textAlignVertical="top"
              style={[styles.input, { backgroundColor: colors.surface }]}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
              contentStyle={styles.inputContent}
            />
            {inputText.length > 0 ? (
              <Text style={[styles.charCounter, { color: colors.textMuted }]}>
                {inputText.length}/{MAX_CHAT_MESSAGE_LENGTH}
              </Text>
            ) : null}
          </View>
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
          onDismiss={() => setConfirmVisible(false)}
          style={{ backgroundColor: colors.surface }}>
          <Dialog.Title style={{ color: colors.text }}>
            Akhiri sesi mengajar?
          </Dialog.Title>
          <Dialog.Content>
            <Text style={[styles.dialogBody, { color: colors.textSecondary }]}>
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
  },
  backButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    margin: 0,
  },
  headerInfo: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    ...typography.subtitle,
  },
  headerSubtitle: {
    ...typography.caption,
  },
  endButton: {
    minHeight: layout.minTouchTarget - 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: layout.borderWidthThin,
    justifyContent: 'center',
    alignItems: 'center',
  },
  endButtonText: {
    ...typography.label,
  },
  objectivesStrip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderBottomWidth: layout.borderWidthThin,
    gap: 2,
  },
  objectivesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  objectivesLabel: {
    ...typography.caption,
    fontWeight: '700',
    flex: 1,
  },
  objectivesText: {
    ...typography.caption,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  errorBannerText: {
    ...typography.caption,
    flex: 1,
  },
  dismissButton: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  dismissText: {
    ...typography.label,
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
    gap: 4,
  },
  userBubble: {
    borderBottomRightRadius: radius.sm / 2,
  },
  studentBubble: {
    borderWidth: layout.borderWidthThin,
    borderBottomLeftRadius: radius.sm / 2,
  },
  bubbleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  senderLabel: {
    ...typography.label,
  },
  replyTypePill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.full,
  },
  replyTypeText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
  },
  messageText: {
    ...typography.body,
  },
  timestamp: {
    ...typography.caption,
    fontSize: 11,
    alignSelf: 'flex-end',
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  typingBubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },
  typingText: {
    ...typography.caption,
  },
  starterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
  },
  starterChip: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  starterText: {
    ...typography.caption,
    fontWeight: '600',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
    padding: spacing.sm,
    borderTopWidth: layout.borderWidthThin,
  },
  inputColumn: {
    flex: 1,
    gap: 2,
  },
  input: {
    maxHeight: spacing.xxl * 2.5,
  },
  inputContent: {
    minHeight: layout.minTouchTarget,
  },
  charCounter: {
    ...typography.caption,
    fontSize: 11,
    alignSelf: 'flex-end',
  },
  sendButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    margin: 0,
  },
  dialogBody: {
    ...typography.body,
  },
});
