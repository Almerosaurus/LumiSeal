import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { IconButton, TextInput } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { useLearningStore } from '@/store/useLearningStore';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { Difficulty, PdfDocument } from '@/types';

const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'Beginner', label: 'Pemula' },
  { value: 'Intermediate', label: 'Menengah' },
  { value: 'Advanced', label: 'Lanjut' },
];

interface FormErrors {
  topic?: string;
  objectives?: string;
  picker?: string;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Ukuran tidak diketahui';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function CreateSessionScreen() {
  const router = useRouter();
  const createSession = useLearningStore((state) => state.createSession);

  const [topic, setTopic] = useState('');
  const [objectives, setObjectives] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('Beginner');
  const [documents, setDocuments] = useState<PdfDocument[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});

  const handlePickDocuments = async () => {
    setErrors((prev) => ({ ...prev, picker: undefined }));
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }

      const nextDocs: PdfDocument[] = result.assets.map((asset, index) => ({
        id: `${asset.uri}-${Date.now()}-${index}`,
        name: asset.name,
        size: asset.size,
        uri: asset.uri,
      }));

      setDocuments((prev) => {
        const existingKeys = new Set(
          prev.map((d) =>
            d.size !== undefined ? `${d.name}::${d.size}` : d.uri
          )
        );
        const uniqueNew = nextDocs.filter((d) => {
          const key = d.size !== undefined ? `${d.name}::${d.size}` : d.uri;
          if (existingKeys.has(key)) return false;
          existingKeys.add(key);
          return true;
        });
        return [...prev, ...uniqueNew];
      });
    } catch {
      setErrors((prev) => ({
        ...prev,
        picker: 'Gagal membuka pemilih dokumen PDF. Coba lagi.',
      }));
    }
  };

  const handleRemoveDocument = (docId: string) => {
    setDocuments((prev) => prev.filter((doc) => doc.id !== docId));
  };

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};
    if (topic.trim().length < 3) {
      nextErrors.topic = 'Topik minimal 3 karakter.';
    }
    if (objectives.trim().length < 8) {
      nextErrors.objectives = 'Tujuan belajar minimal 8 karakter.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleStart = () => {
    if (!validate()) return;

    const sessionId = createSession({
      topic,
      objectives,
      difficulty,
      documents,
    });

    router.replace({
      pathname: '/chat',
      params: { sessionId },
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenContainer
        scroll
        edges={['top', 'bottom', 'left', 'right']}
        contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <IconButton
            icon="arrow-left"
            size={24}
            onPress={() => router.back()}
            accessibilityLabel="Kembali"
            style={styles.backButton}
          />
          <Text style={styles.headerTitle}>Buat Sesi Belajar</Text>
        </View>

        <AppCard style={styles.formCard}>
          <View style={styles.field}>
            <Text style={styles.label}>Topik yang Akan Diajarkan</Text>
            <TextInput
              mode="outlined"
              placeholder="Contoh: Fotosintesis pada Tumbuhan"
              value={topic}
              onChangeText={(text) => {
                setTopic(text);
                if (errors.topic) setErrors((e) => ({ ...e, topic: undefined }));
              }}
              error={Boolean(errors.topic)}
              style={styles.textInput}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {errors.topic ? (
              <Text style={styles.errorText}>{errors.topic}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Tujuan Belajar</Text>
            <TextInput
              mode="outlined"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              placeholder="Apa yang ingin Lumi pahami di akhir sesi ini?"
              value={objectives}
              onChangeText={(text) => {
                setObjectives(text);
                if (errors.objectives) {
                  setErrors((e) => ({ ...e, objectives: undefined }));
                }
              }}
              error={Boolean(errors.objectives)}
              style={styles.textInput}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {errors.objectives ? (
              <Text style={styles.errorText}>{errors.objectives}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Tingkat Kesulitan</Text>
            <View style={styles.difficultyRow}>
              {DIFFICULTIES.map((item) => {
                const selected = difficulty === item.value;
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => setDifficulty(item.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.difficultyChip,
                      selected && styles.difficultyChipSelected,
                    ]}>
                    <Text
                      style={[
                        styles.difficultyText,
                        selected && styles.difficultyTextSelected,
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </AppCard>

        <SectionHeader
          title="Materi PDF (Opsional)"
          subtitle="Pilih satu atau beberapa file PDF sebagai referensi"
        />

        <AppCard style={styles.pdfCard}>
          <AppButton
            label="Pilih Dokumen PDF"
            variant="outline"
            icon="file-pdf-box"
            onPress={handlePickDocuments}
          />
          {errors.picker ? (
            <Text style={styles.errorText}>{errors.picker}</Text>
          ) : null}

          {documents.length === 0 ? (
            <Text style={styles.emptyPdf}>Belum ada PDF dipilih.</Text>
          ) : (
            <View style={styles.docList}>
              {documents.map((doc) => (
                <View key={doc.id} style={styles.docItem}>
                  <View style={styles.docInfo}>
                    <Text
                      style={styles.docName}
                      numberOfLines={1}
                      ellipsizeMode="middle">
                      {doc.name}
                    </Text>
                    <Text style={styles.docSize}>{formatBytes(doc.size)}</Text>
                  </View>
                  <IconButton
                    icon="close"
                    size={20}
                    iconColor={colors.error}
                    onPress={() => handleRemoveDocument(doc.id)}
                    accessibilityLabel={`Hapus ${doc.name}`}
                    style={styles.removeButton}
                  />
                </View>
              ))}
            </View>
          )}
        </AppCard>

        <AppButton
          label="Mulai Mengajar Lumi"
          icon="play-circle-outline"
          onPress={handleStart}
        />
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  backButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    margin: 0,
  },
  headerTitle: {
    ...typography.headline,
    color: colors.text,
    flex: 1,
  },
  formCard: {
    gap: spacing.md,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.text,
  },
  textInput: {
    backgroundColor: colors.surface,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
  },
  difficultyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  difficultyChip: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: layout.borderWidthThin,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  difficultyChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  difficultyText: {
    ...typography.label,
    color: colors.text,
  },
  difficultyTextSelected: {
    color: colors.onPrimary,
  },
  pdfCard: {
    gap: spacing.sm,
  },
  emptyPdf: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
  docList: {
    gap: spacing.xs,
  },
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceVariant,
    borderRadius: radius.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    minHeight: layout.minTouchTarget,
  },
  docInfo: {
    flex: 1,
    gap: spacing.xs / 2,
    paddingVertical: spacing.xs,
  },
  docName: {
    ...typography.subtitle,
    color: colors.text,
  },
  docSize: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  removeButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    margin: 0,
  },
});
