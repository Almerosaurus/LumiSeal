import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { IconButton, TextInput } from 'react-native-paper';
import {
  AppButton,
  AppCard,
  FeatureGateModal,
  ProBadge,
  RuasCaseCard,
  ScreenContainer,
  SectionHeader,
  TrainTrackerExerciseCard,
  type FeatureGateReason,
} from '@/components/ui';
import {
  FREE_MONTHLY_SESSION_LIMIT,
  LUMI_PERSONA_OPTIONS,
} from '@/data/subscriptionPlans';
import {
  RUAS_AREA_PRESETS,
  RuasService,
  type RuasAreaPreset,
} from '@/services/ruasService';
import { TrainTrackerService } from '@/services/trainTrackerService';
import {
  selectMonthlySessionCount,
  useLearningStore,
} from '@/store/useLearningStore';
import {
  getMaxPdfCount,
  isPersonaUnlocked,
  isSubscriptionPro,
  useSubscriptionStore,
} from '@/store/useSubscriptionStore';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';
import type {
  Difficulty,
  LumiPersonaStyle,
  PdfDocument,
  RuasStudyCase,
  RuasStudyCasesResponse,
  TrainTrackerCatalogResponse,
  TrainTrackerExercise,
  TrainTrackerExerciseReference,
  TrainTrackerOutdoorAdviceResponse,
  TrainTrackerOutdoorSafetyLevel,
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

type MaterialSourceTab = 'manual' | 'traintracker' | 'ruas';

const SOURCE_TABS: { id: MaterialSourceTab; label: string; icon: string }[] = [
  { id: 'manual', label: 'Manual', icon: 'pencil-outline' },
  { id: 'traintracker', label: 'TrainTracker', icon: 'dumbbell' },
  { id: 'ruas', label: 'RUAS', icon: 'road-variant' },
];

const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'Beginner', label: 'Pemula' },
  { value: 'Intermediate', label: 'Menengah' },
  { value: 'Advanced', label: 'Lanjut' },
];

const SPORT_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'gym', label: 'Gym' },
  { id: 'running', label: 'Lari' },
  { id: 'basketball', label: 'Basket' },
  { id: 'futsal', label: 'Futsal' },
];

const SAFETY_LABEL: Record<TrainTrackerOutdoorSafetyLevel, string> = {
  aman: 'Aman untuk Outdoor',
  waspada: 'Waspada di Luar Ruangan',
  disarankan_indoor: 'Disarankan Alternatif Indoor',
  tidak_diketahui: 'Data Cuaca Tidak Tersedia',
};

const DEFAULT_VISIBLE_EXERCISES = 8;

export default function CreateSessionScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { topic: initialTopicParam } = useLocalSearchParams<{
    topic?: string;
  }>();

  const sessions = useLearningStore((state) => state.sessions);
  const createSession = useLearningStore((state) => state.createSession);
  const syncSession = useLearningStore((state) => state.syncSession);
  const subscription = useSubscriptionStore((state) => state.subscription);

  const isPro = isSubscriptionPro(subscription);
  const maxPdfs = getMaxPdfCount(subscription);
  const monthlySessionCount = selectMonthlySessionCount(sessions);

  const [sourceTab, setSourceTab] = useState<MaterialSourceTab>('manual');
  const [topic, setTopic] = useState(
    typeof initialTopicParam === 'string' ? initialTopicParam : ''
  );
  const [objectives, setObjectives] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('Beginner');
  const [personaStyle, setPersonaStyle] = useState<LumiPersonaStyle>('curious');
  const [documents, setDocuments] = useState<PdfDocument[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isStarting, setIsStarting] = useState(false);

  const [gateReason, setGateReason] = useState<FeatureGateReason | null>(null);

  // TrainTracker state
  const [ttData, setTtData] = useState<TrainTrackerCatalogResponse | null>(
    null
  );
  const [ttLoading, setTtLoading] = useState(false);
  const [ttError, setTtError] = useState<string | null>(null);
  const [ttSearch, setTtSearch] = useState('');
  const [ttSportFilter, setTtSportFilter] = useState('all');
  const [ttShowAll, setTtShowAll] = useState(false);
  const [ttDetailLoadingId, setTtDetailLoadingId] = useState<string | null>(
    null
  );
  const [selectedTrainTrackerRef, setSelectedTrainTrackerRef] =
    useState<TrainTrackerExerciseReference | null>(null);

  // Outdoor advice state
  const [outdoorAreaId, setOutdoorAreaId] =
    useState<RuasAreaPreset['id']>('bandung-pusat');
  const [outdoorAdvice, setOutdoorAdvice] =
    useState<TrainTrackerOutdoorAdviceResponse | null>(null);
  const [outdoorLoading, setOutdoorLoading] = useState(false);
  const [outdoorError, setOutdoorError] = useState<string | null>(null);

  // RUAS state
  const [selectedAreaId, setSelectedAreaId] =
    useState<RuasAreaPreset['id']>('bandung-pusat');
  const [ruasData, setRuasData] = useState<RuasStudyCasesResponse | null>(null);
  const [ruasLoading, setRuasLoading] = useState(true);
  const [ruasError, setRuasError] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);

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

  const loadTrainTrackerCatalog = useCallback(
    async (forceRefresh = false) => {
      setTtLoading(true);
      setTtError(null);
      try {
        const result = await TrainTrackerService.getExercises({ forceRefresh });
        setTtData(result);
      } catch (err) {
        setTtError(
          err instanceof Error && err.message
            ? err.message
            : 'Gagal memuat katalog latihan TrainTracker.'
        );
      } finally {
        setTtLoading(false);
      }
    },
    []
  );

  const loadOutdoorAdvice = useCallback(
    async (exerciseId: string, areaId: RuasAreaPreset['id']) => {
      setOutdoorLoading(true);
      setOutdoorError(null);
      try {
        const result = await TrainTrackerService.getOutdoorAdvice(
          exerciseId,
          areaId
        );
        setOutdoorAdvice(result);
      } catch (err) {
        setOutdoorError(
          err instanceof Error && err.message
            ? err.message
            : 'Gagal memuat rekomendasi kondisi luar ruangan.'
        );
      } finally {
        setOutdoorLoading(false);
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

  const handleSelectSourceTab = (tab: MaterialSourceTab) => {
    setSourceTab(tab);
    if (tab === 'traintracker' && !ttData && !ttLoading && !ttError) {
      void loadTrainTrackerCatalog(false);
    }
  };

  const filteredExercises = useMemo(() => {
    const list = ttData?.exercises ?? [];
    const q = ttSearch.trim().toLowerCase();
    return list.filter((item) => {
      if (ttSportFilter !== 'all' && item.sport.toLowerCase() !== ttSportFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          item.name,
          item.sport,
          item.focus,
          item.guide.muscles,
          item.cue,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [ttData?.exercises, ttSearch, ttSportFilter]);

  const visibleExercises = useMemo(() => {
    if (ttShowAll || ttSearch.trim().length > 0) {
      return filteredExercises;
    }
    return filteredExercises.slice(0, DEFAULT_VISIBLE_EXERCISES);
  }, [filteredExercises, ttShowAll, ttSearch]);

  const handleSelectArea = (areaId: RuasAreaPreset['id']) => {
    setSelectedAreaId(areaId);
    void loadRuasStudyCases(areaId);
  };

  const handleSelectStudyCase = (studyCase: RuasStudyCase) => {
    setTopic(studyCase.topic);
    setObjectives(studyCase.objectives);
    setDifficulty(studyCase.difficulty);
    setSelectedCaseId(studyCase.id);
    setSelectedTrainTrackerRef(null);
    setOutdoorAdvice(null);
    setOutdoorError(null);
    setAppliedNotice(
      'Topik diisi dari studi kasus RUAS — kamu tetap bisa mengedit sebelum mulai.'
    );
    setErrors((prev) => ({
      ...prev,
      topic: undefined,
      objectives: undefined,
    }));
  };

  const handleSelectTrainTrackerExercise = async (
    exercise: TrainTrackerExercise
  ) => {
    setTtDetailLoadingId(exercise.id);
    setTtError(null);
    try {
      const detail = await TrainTrackerService.getExerciseDetail(exercise.id);
      setTopic(detail.sessionPreset.topic);
      setObjectives(detail.sessionPreset.objectives);
      setDifficulty(detail.sessionPreset.difficulty);
      setSelectedTrainTrackerRef(detail.reference);
      setSelectedCaseId(null);
      setAppliedNotice(
        detail.stale
          ? `Materi "${detail.exercise.name}" diisi dari cache TrainTracker (Data mungkin kedaluwarsa).`
          : `Materi "${detail.exercise.name}" diisi dari katalog TrainTracker — siap diajarkan ke Lumi.`
      );
      setErrors((prev) => ({
        ...prev,
        topic: undefined,
        objectives: undefined,
      }));

      const isOutdoor =
        detail.exercise.sport === 'running' ||
        detail.exercise.locations.includes('outdoor');
      if (isOutdoor) {
        void loadOutdoorAdvice(detail.exercise.id, outdoorAreaId);
      } else {
        setOutdoorAdvice(null);
        setOutdoorError(null);
      }
    } catch (err) {
      setTtError(
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mengambil detail gerakan TrainTracker.'
      );
    } finally {
      setTtDetailLoadingId(null);
    }
  };

  const handleSelectOutdoorArea = (areaId: RuasAreaPreset['id']) => {
    setOutdoorAreaId(areaId);
    if (selectedTrainTrackerRef) {
      void loadOutdoorAdvice(selectedTrainTrackerRef.exerciseId, areaId);
    }
  };

  const handleAppendOutdoorContext = () => {
    if (!outdoorAdvice) return;
    const altNames = outdoorAdvice.indoorAlternatives
      .slice(0, 2)
      .map((item) => item.name)
      .join(', ');
    const weatherText =
      outdoorAdvice.weather && outdoorAdvice.weather.temperatureC !== null
        ? `Cuaca RUAS ${outdoorAdvice.weather.temperatureC}°C, hujan ${outdoorAdvice.weather.precipitationMm ?? 0} mm.`
        : '';
    const riskText = outdoorAdvice.roadRisk
      ? `Risiko jalan RUAS: ${outdoorAdvice.roadRisk.riskLevel} (skor ${outdoorAdvice.roadRisk.riskScore.toFixed(1)}).`
      : '';
    const comparisonNote = [
      'Konteks kondisi luar ruangan (RUAS):',
      weatherText,
      riskText,
      outdoorAdvice.summary,
      altNames ? `Alternatif indoor TrainTracker: ${altNames}.` : '',
      `Saran waktu: ${outdoorAdvice.bestTimeSuggestion}`,
    ]
      .filter(Boolean)
      .join(' ');

    setObjectives((prev) => {
      if (prev.includes('Konteks kondisi luar ruangan (RUAS):')) return prev;
      const merged = prev.trim()
        ? `${prev.trim()}\n\n${comparisonNote}`
        : comparisonNote;
      return merged.slice(0, MAX_OBJECTIVES_LENGTH);
    });
    setAppliedNotice(
      'Konteks cuaca/risiko RUAS dan alternatif indoor ditambahkan ke Tujuan Belajar.'
    );
  };

  const handlePickDocuments = async () => {
    setErrors((prev) => ({ ...prev, picker: undefined }));
    if (documents.length >= maxPdfs) {
      setGateReason('pdf_limit');
      return;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        multiple: isPro,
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

      const merged = mergeUniqueDocuments(documents, nextDocs);
      if (merged.length > maxPdfs) {
        setDocuments(merged.slice(0, maxPdfs));
        setGateReason('pdf_limit');
        return;
      }
      setDocuments(merged);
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

  const handleSelectPersona = (style: LumiPersonaStyle) => {
    if (!isPersonaUnlocked(style, subscription)) {
      setGateReason('persona');
      return;
    }
    setPersonaStyle(style);
  };

  const validate = (): boolean => {
    const nextErrors = validateCreateSession(topic, objectives);
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleStart = async () => {
    if (!validate()) return;
    if (!isPro && monthlySessionCount >= FREE_MONTHLY_SESSION_LIMIT) {
      setGateReason('session_limit');
      return;
    }

    setIsStarting(true);
    try {
      const effectivePersona: LumiPersonaStyle = isPersonaUnlocked(
        personaStyle,
        subscription
      )
        ? personaStyle
        : 'curious';
      const sessionId = createSession({
        topic,
        objectives,
        difficulty,
        personaStyle: effectivePersona,
        documents,
        ...(selectedTrainTrackerRef
          ? { trainTrackerReference: selectedTrainTrackerRef }
          : {}),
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
            iconColor={colors.text}
            onPress={() => router.back()}
            accessibilityLabel="Kembali"
            style={styles.backButton}
          />
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Buat Sesi Belajar
          </Text>
          {!isPro ? (
            <View
              style={[
                styles.quotaChip,
                { backgroundColor: colors.primaryContainer },
              ]}>
              <Text
                style={[
                  styles.quotaChipText,
                  { color: colors.onPrimaryContainer },
                ]}>
                {monthlySessionCount}/{FREE_MONTHLY_SESSION_LIMIT} bln
              </Text>
            </View>
          ) : (
            <ProBadge label="PRO" size="sm" />
          )}
        </View>

        <View style={styles.sourceTabRow}>
          {SOURCE_TABS.map((tab) => {
            const active = sourceTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => handleSelectSourceTab(tab.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.sourceTab,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.outline,
                  },
                ]}>
                <MaterialCommunityIcons
                  name={tab.icon as never}
                  size={16}
                  color={active ? colors.onPrimary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.sourceTabText,
                    { color: active ? colors.onPrimary : colors.text },
                  ]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {sourceTab === 'traintracker' ? (
          <View style={styles.integrationSection}>
            <SectionHeader
              title="Belajar Teknik Olahraga"
              subtitle="Pilih gerakan dari katalog TrainTracker untuk diajarkan ke Lumi"
              actionLabel="Muat Ulang"
              onActionPress={() => {
                void loadTrainTrackerCatalog(true);
              }}
            />

            <TextInput
              mode="outlined"
              placeholder="Cari gerakan (mis. Bench Press, Squat, Lari)..."
              value={ttSearch}
              onChangeText={setTtSearch}
              left={<TextInput.Icon icon="magnify" />}
              style={{ backgroundColor: colors.surface }}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />

            <View style={styles.areaRow}>
              {SPORT_FILTERS.map((item) => {
                const selected = ttSportFilter === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setTtSportFilter(item.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.areaChip,
                      {
                        backgroundColor: selected
                          ? colors.primaryContainer
                          : colors.surface,
                        borderColor: selected ? colors.primary : colors.outline,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.areaChipText,
                        {
                          color: selected
                            ? colors.onPrimaryContainer
                            : colors.textSecondary,
                        },
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {ttData?.stale ? (
              <AppCard
                style={[
                  styles.staleCard,
                  {
                    backgroundColor: colors.warningContainer,
                    borderColor: colors.warning,
                  },
                ]}>
                <Text style={[styles.staleTitle, { color: colors.warning }]}>
                  Data mungkin kedaluwarsa
                </Text>
                <Text style={[styles.staleText, { color: colors.text }]}>
                  Server TrainTracker sedang tidak tersedia. Menampilkan katalog
                  terakhir dari cache perangkat.
                </Text>
              </AppCard>
            ) : ttData ? (
              <AppCard variant="tinted" style={styles.ruasMetaCard}>
                <Text style={[styles.ruasMetaTitle, { color: colors.text }]}>
                  Katalog TrainTracker ({filteredExercises.length} gerakan)
                </Text>
                <Text
                  style={[styles.ruasMetaText, { color: colors.textSecondary }]}>
                  Sumber: {ttData.source === 'live' ? 'Live API' : 'Cache lokal'}
                  {ttData.etag ? ` • ETag ${ttData.etag}` : ''}
                </Text>
              </AppCard>
            ) : null}

            {ttLoading ? (
              <Text
                style={[
                  styles.ruasStatusText,
                  { color: colors.textSecondary },
                ]}>
                Mengambil katalog latihan dari TrainTracker...
              </Text>
            ) : null}

            {ttError ? (
              <AppCard style={styles.ruasErrorCard}>
                <Text style={[styles.errorText, { color: colors.error }]}>
                  {ttError}
                </Text>
                <AppButton
                  label="Coba Muat Ulang TrainTracker"
                  variant="outline"
                  onPress={() => {
                    void loadTrainTrackerCatalog(true);
                  }}
                />
              </AppCard>
            ) : null}

            {visibleExercises.length > 0 ? (
              <View style={styles.ruasList}>
                {visibleExercises.map((exercise) => (
                  <TrainTrackerExerciseCard
                    key={exercise.id}
                    exercise={exercise}
                    selected={selectedTrainTrackerRef?.exerciseId === exercise.id}
                    loading={ttDetailLoadingId === exercise.id}
                    onSelect={(item) => {
                      void handleSelectTrainTrackerExercise(item);
                    }}
                  />
                ))}
                {!ttShowAll &&
                ttSearch.trim().length === 0 &&
                filteredExercises.length > DEFAULT_VISIBLE_EXERCISES ? (
                  <AppButton
                    label={`Tampilkan Semua (${filteredExercises.length} gerakan)`}
                    variant="outline"
                    onPress={() => setTtShowAll(true)}
                  />
                ) : null}
              </View>
            ) : !ttLoading && !ttError && ttData ? (
              <AppCard>
                <Text style={[styles.emptyPdf, { color: colors.textMuted }]}>
                  Tidak ada gerakan yang cocok dengan pencarianmu.
                </Text>
              </AppCard>
            ) : null}

            {selectedTrainTrackerRef &&
            (selectedTrainTrackerRef.sport === 'running' ||
              selectedTrainTrackerRef.locations.includes('outdoor')) ? (
              <AppCard variant="tinted" style={styles.outdoorCard}>
                <Text style={[styles.ruasMetaTitle, { color: colors.text }]}>
                  Kondisi Luar Ruangan (RUAS) — {selectedTrainTrackerRef.name}
                </Text>
                <View style={styles.areaRow}>
                  {RUAS_AREA_PRESETS.map((preset) => {
                    const selected = outdoorAreaId === preset.id;
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => handleSelectOutdoorArea(preset.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        style={[
                          styles.areaChip,
                          {
                            backgroundColor: selected
                              ? colors.primaryContainer
                              : colors.surface,
                            borderColor: selected
                              ? colors.primary
                              : colors.outline,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.areaChipText,
                            {
                              color: selected
                                ? colors.onPrimaryContainer
                                : colors.textSecondary,
                            },
                          ]}>
                          {preset.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {outdoorLoading ? (
                  <Text
                    style={[
                      styles.ruasStatusText,
                      { color: colors.textSecondary },
                    ]}>
                    Mengecek cuaca dan risiko jalan RUAS...
                  </Text>
                ) : null}

                {outdoorError ? (
                  <Text style={[styles.errorText, { color: colors.error }]}>
                    {outdoorError}
                  </Text>
                ) : null}

                {outdoorAdvice ? (
                  <View style={styles.outdoorBody}>
                    <View
                      style={[
                        styles.safetyBadge,
                        {
                          backgroundColor:
                            outdoorAdvice.safetyLevel === 'disarankan_indoor'
                              ? colors.errorContainer
                              : outdoorAdvice.safetyLevel === 'waspada'
                                ? colors.warningContainer
                                : outdoorAdvice.safetyLevel === 'aman'
                                  ? colors.successContainer
                                  : colors.surface,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.safetyBadgeText,
                          { color: colors.text },
                        ]}>
                        {SAFETY_LABEL[outdoorAdvice.safetyLevel]}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.ruasMetaText,
                        { color: colors.textSecondary },
                      ]}>
                      {outdoorAdvice.summary}
                    </Text>
                    {outdoorAdvice.weather &&
                    outdoorAdvice.weather.temperatureC !== null ? (
                      <Text
                        style={[
                          styles.ruasMetaText,
                          { color: colors.textSecondary },
                        ]}>
                        Cuaca: {outdoorAdvice.weather.temperatureC}°C • Hujan{' '}
                        {outdoorAdvice.weather.precipitationMm ?? 0} mm • Angin{' '}
                        {outdoorAdvice.weather.windSpeedKmh ?? 0} km/jam
                      </Text>
                    ) : null}
                    {outdoorAdvice.roadRisk ? (
                      <Text
                        style={[
                          styles.ruasMetaText,
                          { color: colors.textSecondary },
                        ]}>
                        Risiko jalan RUAS: {outdoorAdvice.roadRisk.riskLevel}{' '}
                        (skor {outdoorAdvice.roadRisk.riskScore.toFixed(1)})
                      </Text>
                    ) : null}
                    <Text
                      style={[
                        styles.ruasMetaText,
                        { color: colors.textSecondary },
                      ]}>
                      Basis analisis:{' '}
                      {outdoorAdvice.basedOn === 'weather+road-risk'
                        ? 'Cuaca + Risiko Jalan RUAS'
                        : outdoorAdvice.basedOn === 'weather-only'
                          ? 'Cuaca RUAS (API key risk:read belum aktif)'
                          : 'Data RUAS tidak tersedia'}
                    </Text>
                    <Text
                      style={[
                        styles.ruasMetaText,
                        { color: colors.textSecondary },
                      ]}>
                      Saran waktu: {outdoorAdvice.bestTimeSuggestion}
                    </Text>
                    <AppButton
                      label="Sertakan Konteks Cuaca ke Tujuan Belajar"
                      variant="outline"
                      icon="weather-partly-cloudy"
                      onPress={handleAppendOutdoorContext}
                    />
                    {outdoorAdvice.indoorAlternatives.length > 0 ? (
                      <View style={styles.indoorWrap}>
                        <Text
                          style={[
                            styles.ruasMetaTitle,
                            { color: colors.text },
                          ]}>
                          Alternatif Indoor dari TrainTracker:
                        </Text>
                        {outdoorAdvice.indoorAlternatives.map((alt) => (
                          <AppButton
                            key={alt.id}
                            label={`Ganti ke ${alt.name} (Indoor)`}
                            variant="outline"
                            onPress={() => {
                              void handleSelectTrainTrackerExercise(alt);
                            }}
                          />
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </AppCard>
            ) : null}
          </View>
        ) : null}

        {sourceTab === 'ruas' ? (
          <View style={styles.integrationSection}>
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
                      {
                        backgroundColor: selected
                          ? colors.primaryContainer
                          : colors.surface,
                        borderColor: selected ? colors.primary : colors.outline,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.areaChipText,
                        {
                          color: selected
                            ? colors.onPrimaryContainer
                            : colors.textSecondary,
                        },
                      ]}>
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {ruasData ? (
              <AppCard variant="tinted" style={styles.ruasMetaCard}>
                <Text style={[styles.ruasMetaTitle, { color: colors.text }]}>
                  {ruasData.source === 'live'
                    ? 'Data Live RUAS'
                    : ruasData.source === 'cache'
                      ? ruasData.stale
                        ? 'Cache Terakhir RUAS (Data mungkin kedaluwarsa)'
                        : 'Cache RUAS'
                      : 'Mode Terbatas RUAS'}
                </Text>
                {ruasData.guide?.configured && ruasData.guide.version ? (
                  <Text
                    style={[
                      styles.ruasMetaText,
                      { color: colors.textSecondary },
                    ]}>
                    Versi Panduan Sertifikasi RUAS: v{ruasData.guide.version}
                  </Text>
                ) : null}
                {ruasData.weather && ruasData.weather.temperatureC !== null ? (
                  <Text
                    style={[
                      styles.ruasMetaText,
                      { color: colors.textSecondary },
                    ]}>
                    Cuaca area: {ruasData.weather.temperatureC}°C • Curah hujan{' '}
                    {ruasData.weather.precipitationMm ?? 0} mm (
                    {ruasData.weather.source})
                  </Text>
                ) : null}
                {ruasData.roadRisk ? (
                  <Text
                    style={[
                      styles.ruasMetaText,
                      { color: colors.textSecondary },
                    ]}>
                    Risiko area: {ruasData.roadRisk.riskLevel} (skor{' '}
                    {ruasData.roadRisk.riskScore.toFixed(1)})
                  </Text>
                ) : null}
                {ruasData.warnings.slice(0, 2).map((warning, idx) => (
                  <Text
                    key={idx}
                    style={[styles.ruasWarningText, { color: colors.warning }]}>
                    • {warning}
                  </Text>
                ))}
              </AppCard>
            ) : null}

            {ruasLoading ? (
              <Text
                style={[
                  styles.ruasStatusText,
                  { color: colors.textSecondary },
                ]}>
                Mengambil studi kasus dari RUAS...
              </Text>
            ) : null}

            {ruasError ? (
              <AppCard style={styles.ruasErrorCard}>
                <Text style={[styles.errorText, { color: colors.error }]}>
                  {ruasError}
                </Text>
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
          </View>
        ) : null}

        {selectedTrainTrackerRef ? (
          <AppCard
            style={{
              backgroundColor: colors.primaryContainer,
              borderColor: colors.primary,
            }}>
            <View style={styles.attachedRefRow}>
              <View style={styles.docInfo}>
                <Text style={[styles.ruasMetaTitle, { color: colors.text }]}>
                  Referensi Terpasang: {selectedTrainTrackerRef.name}
                </Text>
                <Text
                  style={[
                    styles.ruasMetaText,
                    { color: colors.onPrimaryContainer },
                  ]}>
                  {selectedTrainTrackerRef.keyPoints.length} langkah •{' '}
                  {selectedTrainTrackerRef.commonMistakes.length} kesalahan umum
                  • variasi lebih mudah/sulit akan tampil di halaman Penilaian
                </Text>
              </View>
              <IconButton
                icon="close"
                size={20}
                iconColor={colors.onPrimaryContainer}
                onPress={() => {
                  setSelectedTrainTrackerRef(null);
                  setOutdoorAdvice(null);
                }}
                accessibilityLabel="Lepas referensi TrainTracker"
              />
            </View>
          </AppCard>
        ) : null}

        <AppCard variant="elevated" style={styles.formCard}>
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>
              Topik yang Akan Diajarkan
            </Text>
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
              style={{ backgroundColor: colors.surface }}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {errors.topic ? (
              <Text style={[styles.errorText, { color: colors.error }]}>
                {errors.topic}
              </Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>
              Tujuan Belajar
            </Text>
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
              style={{ backgroundColor: colors.surface }}
              outlineColor={colors.outline}
              activeOutlineColor={colors.primary}
            />
            {errors.objectives ? (
              <Text style={[styles.errorText, { color: colors.error }]}>
                {errors.objectives}
              </Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>
              Tingkat Kesulitan
            </Text>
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
                      {
                        backgroundColor: selected
                          ? colors.primary
                          : colors.surface,
                        borderColor: selected ? colors.primary : colors.outline,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.difficultyText,
                        { color: selected ? colors.onPrimary : colors.text },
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
          title="Gaya Mengajar Lumi"
          subtitle="Pilih cara Lumi menanggapi dan menguji penjelasanmu"
          badge={!isPro ? <ProBadge label="3 GAYA PRO" size="sm" /> : undefined}
        />

        <View style={styles.personaGrid}>
          {LUMI_PERSONA_OPTIONS.map((option) => {
            const unlocked = isPersonaUnlocked(option.id, subscription);
            const selected = personaStyle === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => handleSelectPersona(option.id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[
                  styles.personaCard,
                  {
                    backgroundColor: selected
                      ? colors.primaryContainer
                      : colors.surface,
                    borderColor: selected ? colors.primary : colors.outline,
                    borderWidth: selected
                      ? layout.borderWidthMedium
                      : layout.borderWidthThin,
                  },
                ]}>
                <View style={styles.personaTop}>
                  <MaterialCommunityIcons
                    name={option.icon as never}
                    size={20}
                    color={
                      selected
                        ? colors.primary
                        : unlocked
                          ? colors.textSecondary
                          : colors.proAccent
                    }
                  />
                  {option.proOnly && !unlocked ? (
                    <ProBadge label="PRO" size="sm" />
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.personaLabel,
                    {
                      color: selected
                        ? colors.onPrimaryContainer
                        : colors.text,
                    },
                  ]}>
                  {option.label}
                </Text>
                <Text
                  style={[
                    styles.personaDesc,
                    {
                      color: selected
                        ? colors.onPrimaryContainer
                        : colors.textSecondary,
                    },
                  ]}>
                  {option.description}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <SectionHeader
          title="Materi PDF (Opsional)"
          subtitle={
            isPro
              ? `Pilih hingga ${maxPdfs} file PDF sebagai referensi`
              : `Paket Gratis mendukung ${maxPdfs} PDF (Pro: hingga 10 PDF)`
          }
        />

        <AppCard style={styles.pdfCard}>
          <AppButton
            label="Pilih Dokumen PDF"
            variant="outline"
            icon="file-pdf-box"
            onPress={handlePickDocuments}
          />
          {errors.picker ? (
            <Text style={[styles.errorText, { color: colors.error }]}>
              {errors.picker}
            </Text>
          ) : null}

          {documents.length === 0 ? (
            <Text style={[styles.emptyPdf, { color: colors.textMuted }]}>
              Belum ada PDF dipilih.
            </Text>
          ) : (
            <View style={styles.docList}>
              {documents.map((doc) => (
                <View
                  key={doc.id}
                  style={[
                    styles.docItem,
                    { backgroundColor: colors.surfaceVariant },
                  ]}>
                  <View style={styles.docInfo}>
                    <Text
                      style={[styles.docName, { color: colors.text }]}
                      numberOfLines={1}
                      ellipsizeMode="middle">
                      {doc.name}
                    </Text>
                    <Text
                      style={[styles.docSize, { color: colors.textSecondary }]}>
                      {formatBytes(doc.size)}
                    </Text>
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

        {appliedNotice ? (
          <Text
            style={[
              styles.appliedNotice,
              { color: colors.onSuccessContainer },
            ]}>
            {appliedNotice}
          </Text>
        ) : null}

        <AppButton
          label="Mulai Mengajar Lumi"
          icon="play-circle-outline"
          loading={isStarting}
          disabled={isStarting}
          onPress={handleStart}
        />
      </ScreenContainer>

      <FeatureGateModal
        visible={gateReason !== null}
        reason={gateReason ?? 'persona'}
        onDismiss={() => setGateReason(null)}
        onUpgrade={() => {
          setGateReason(null);
          router.push('/premium');
        }}
      />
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
    flex: 1,
  },
  quotaChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  quotaChipText: {
    ...typography.caption,
    fontWeight: '700',
  },
  sourceTabRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  sourceTab: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.md,
    borderWidth: layout.borderWidthThin,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.xs,
  },
  sourceTabText: {
    ...typography.label,
    fontSize: 12,
  },
  integrationSection: {
    gap: spacing.sm,
  },
  staleCard: {
    gap: spacing.xs / 2,
  },
  staleTitle: {
    ...typography.label,
  },
  staleText: {
    ...typography.caption,
  },
  outdoorCard: {
    gap: spacing.sm,
  },
  outdoorBody: {
    gap: spacing.xs,
  },
  safetyBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
    borderRadius: radius.full,
  },
  safetyBadgeText: {
    ...typography.caption,
    fontWeight: '700',
  },
  indoorWrap: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  attachedRefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  formCard: {
    gap: spacing.md,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
  },
  errorText: {
    ...typography.caption,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  difficultyText: {
    ...typography.label,
  },
  personaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  personaCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: radius.lg,
    padding: spacing.sm,
    gap: 4,
  },
  personaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  personaLabel: {
    ...typography.subtitle,
  },
  personaDesc: {
    ...typography.caption,
  },
  pdfCard: {
    gap: spacing.sm,
  },
  emptyPdf: {
    ...typography.caption,
    textAlign: 'center',
  },
  docList: {
    gap: spacing.xs,
  },
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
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
  },
  docSize: {
    ...typography.caption,
  },
  removeButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    margin: 0,
  },
  appliedNotice: {
    ...typography.caption,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  areaChipText: {
    ...typography.caption,
    fontWeight: '600',
  },
  ruasMetaCard: {
    gap: spacing.xs / 2,
  },
  ruasMetaTitle: {
    ...typography.label,
  },
  ruasMetaText: {
    ...typography.caption,
  },
  ruasWarningText: {
    ...typography.caption,
  },
  ruasStatusText: {
    ...typography.caption,
    textAlign: 'center',
  },
  ruasErrorCard: {
    gap: spacing.sm,
  },
  ruasList: {
    gap: spacing.sm,
  },
});
