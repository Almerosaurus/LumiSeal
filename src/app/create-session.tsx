import { useCallback, useEffect, useState } from 'react';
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
  RuasCaseCard,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import { RUAS_AREA_PRESETS, RuasService, type RuasAreaPreset } from '@/services/ruasService';
import { useLearningStore } from '@/store/useLearningStore';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type {
  Difficulty,
  PdfDocument,
  RuasStudyCase,
  RuasStudyCasesResponse,
} from '@/types';
import {
  MAX_OBJECTIVES_LENGTH,
  MAX_TOPIC_LENGTH,
} from '@/utils/validationLimits';
import {
  formatBytes,
  mergeUniqueDocuments,
  validateCreateSession,
  type CreateSessionFormErrors as FormErrors,
} from '@/utils/createSession';

const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'Beginner', label: 'Pemula' },
  { value: 'Intermediate', label: 'Menengah' },
  { value: 'Advanced', label: 'Lanjut' },
];

export default function CreateSessionScreen() {
  const router = useRouter();
  const createSession = useLearningStore((state) => state.createSession);
  const syncSession = useLearningStore((state) => state.syncSession);

  const [topic, setTopic] = useState('');
  const [objectives, setObjectives] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('Beginner');
  const [documents, setDocuments] = useState<PdfDocument[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isStarting, setIsStarting] = useState(false);

  const [selectedAreaId, setSelectedAreaId] =
    useState<RuasAreaPreset['id']>('bandung-pusat');
  const [ruasData, setRuasData] = useState<RuasStudyCasesResponse | null>(null);
  const [ruasLoading, setRuasLoading] = useState(true);
  const [ruasError, setRuasError] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [ruasAppliedNotice, setRuasAppliedNotice] = useState<string | null>(
    null
  );

  const loadRuasStudyCases = useCallback(
    async (areaId: RuasAreaPreset['id']) => {
      setRuasLoading(true);
      setRuasError(null);
      try {
        const result = await RuasService.getStudyCases(areaId);
        setRuasData(result);
      } catch (err) {
        setRuasError(
          err instanceof Error && err.message
            ? err.message
            : 'Gagal memuat studi kasus dari RUAS.'
        );
      } finally {
        setRuasLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    RuasService.getStudyCases('bandung-pusat')
      .then((result) => {
        if (active) setRuasData(result);
      })
      .catch((err) => {
        if (active) {
          setRuasError(
            err instanceof Error && err.message
              ? err.message
              : 'Gagal memuat studi kasus dari RUAS.'
          );
        }
      })
      .finally(() => {
        if (active) setRuasLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectArea = (areaId: RuasAreaPreset['id']) => {
    setSelectedAreaId(areaId);
    void loadRuasStudyCases(areaId);
  };

  const handleSelectStudyCase = (studyCase: RuasStudyCase) => {
    setTopic(studyCase.topic);
    setObjectives(studyCase.objectives);
    setDifficulty(studyCase.difficulty);
    setSelectedCaseId(studyCase.id);
    setRuasAppliedNotice(
      'Topik diisi dari studi kasus RUAS — kamu tetap bisa mengedit sebelum mulai.'
    );
    setErrors((prev) => ({
      ...prev,
      topic: undefined,
      objectives: undefined,
    }));
  };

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

      setDocuments((prev) => mergeUniqueDocuments(prev, nextDocs));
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
    const nextErrors = validateCreateSession(topic, objectives);
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleStart = async () => {
    if (!validate()) return;

    setIsStarting(true);
    try {
      const sessionId = createSession({
        topic,
        objectives,
        difficulty,
        documents,
      });
      await syncSession(sessionId);
      router.replace({
        pathname: '/chat',
        params: { sessionId },
      });
    } catch {
      // An authentication failure is handled by the root protected-route guard.
    } finally {
      setIsStarting(false);
    }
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
              maxLength={MAX_TOPIC_LENGTH}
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
              maxLength={MAX_OBJECTIVES_LENGTH}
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
          loading={isStarting}
          disabled={isStarting}
          onPress={handleStart}
        />

        {ruasAppliedNotice ? (
          <Text style={styles.appliedNotice}>{ruasAppliedNotice}</Text>
        ) : null}

        <SectionHeader
          title="Studi Kasus dari RUAS"
          subtitle="Isi topik otomatis dari kondisi jalan & panduan pelaporan RUAS"
          actionLabel="Muat Ulang"
          onActionPress={() => {
            void loadRuasStudyCases(selectedAreaId);
          }}
        />

        <View style={styles.areaRow}>
          {RUAS_AREA_PRESETS.map((preset) => {
            const selected = selectedAreaId === preset.id;
            return (
              <Pressable
                key={preset.id}
                onPress={() => handleSelectArea(preset.id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[
                  styles.areaChip,
                  selected && styles.areaChipSelected,
                ]}>
                <Text
                  style={[
                    styles.areaChipText,
                    selected && styles.areaChipTextSelected,
                  ]}>
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {ruasData ? (
          <AppCard style={styles.ruasMetaCard}>
            <Text style={styles.ruasMetaTitle}>
              {ruasData.source === 'live'
                ? 'Data Live RUAS'
                : ruasData.source === 'cache'
                  ? ruasData.stale
                    ? 'Cache Terakhir RUAS (Mode Offline/Gangguan)'
                    : 'Cache RUAS'
                  : 'Mode Terbatas RUAS'}
            </Text>
            {ruasData.weather && ruasData.weather.temperatureC !== null ? (
              <Text style={styles.ruasMetaText}>
                Cuaca area: {ruasData.weather.temperatureC}°C • Curah hujan{' '}
                {ruasData.weather.precipitationMm ?? 0} mm (
                {ruasData.weather.source})
              </Text>
            ) : null}
            {ruasData.roadRisk ? (
              <Text style={styles.ruasMetaText}>
                Risiko area: {ruasData.roadRisk.riskLevel} (skor{' '}
                {ruasData.roadRisk.riskScore.toFixed(1)})
              </Text>
            ) : null}
            {ruasData.warnings.slice(0, 2).map((warning, idx) => (
              <Text key={idx} style={styles.ruasWarningText}>
                • {warning}
              </Text>
            ))}
          </AppCard>
        ) : null}

        {ruasLoading ? (
          <Text style={styles.ruasStatusText}>
            Mengambil studi kasus dari RUAS...
          </Text>
        ) : null}

        {ruasError ? (
          <AppCard style={styles.ruasErrorCard}>
            <Text style={styles.errorText}>{ruasError}</Text>
            <AppButton
              label="Coba Muat Ulang RUAS"
              variant="outline"
              onPress={() => {
                void loadRuasStudyCases(selectedAreaId);
              }}
            />
          </AppCard>
        ) : null}

        {ruasData && ruasData.studyCases.length > 0 ? (
          <View style={styles.ruasList}>
            {ruasData.studyCases.map((studyCase) => (
              <RuasCaseCard
                key={studyCase.id}
                studyCase={studyCase}
                selected={selectedCaseId === studyCase.id}
                onSelect={handleSelectStudyCase}
              />
            ))}
          </View>
        ) : null}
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
  appliedNotice: {
    ...typography.caption,
    color: colors.success,
    textAlign: 'center',
  },
  areaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  areaChip: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: layout.borderWidthThin,
    borderColor: colors.outline,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  areaChipSelected: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primary,
  },
  areaChipText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  areaChipTextSelected: {
    color: colors.onPrimaryContainer,
  },
  ruasMetaCard: {
    gap: spacing.xs / 2,
    backgroundColor: colors.surfaceVariant,
  },
  ruasMetaTitle: {
    ...typography.label,
    color: colors.text,
  },
  ruasMetaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  ruasWarningText: {
    ...typography.caption,
    color: colors.warning,
  },
  ruasStatusText: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  ruasErrorCard: {
    gap: spacing.sm,
  },
  ruasList: {
    gap: spacing.sm,
  },
});
