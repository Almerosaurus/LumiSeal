import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing, typography, useAppTheme } from '@/theme';
import type { TrainTrackerExercise, TrainTrackerLevel } from '@/types';
import { AppButton } from './AppButton';
import { AppCard } from './AppCard';

const SPORT_LABEL: Record<string, string> = {
  gym: 'Gym',
  running: 'Lari',
  basketball: 'Basket',
  futsal: 'Futsal',
};

const LEVEL_LABEL: Record<TrainTrackerLevel, string> = {
  beginner: 'Pemula',
  intermediate: 'Menengah',
  advanced: 'Lanjut',
};

interface TrainTrackerExerciseCardProps {
  exercise: TrainTrackerExercise;
  selected?: boolean;
  loading?: boolean;
  onSelect: (exercise: TrainTrackerExercise) => void;
}

export function TrainTrackerExerciseCard({
  exercise,
  selected = false,
  loading = false,
  onSelect,
}: TrainTrackerExerciseCardProps) {
  const { colors } = useAppTheme();
  const sportLabel = SPORT_LABEL[exercise.sport.toLowerCase()] ?? exercise.sport;
  const levelLabel = LEVEL_LABEL[exercise.level] ?? exercise.level;
  const isOutdoor =
    exercise.sport === 'running' || exercise.locations.includes('outdoor');

  return (
    <AppCard
      style={[
        styles.card,
        selected && {
          borderColor: colors.primary,
          backgroundColor: colors.primaryContainer,
        },
      ]}>
      <View style={styles.badgeRow}>
        <View
          style={[styles.badge, { backgroundColor: colors.primaryContainer }]}>
          <Text
            style={[styles.badgeText, { color: colors.onPrimaryContainer }]}>
            {sportLabel}
          </Text>
        </View>
        <View
          style={[styles.badge, { backgroundColor: colors.surfaceVariant }]}>
          <Text style={[styles.badgeText, { color: colors.textSecondary }]}>
            {levelLabel}
          </Text>
        </View>
        {isOutdoor ? (
          <View
            style={[
              styles.badge,
              { backgroundColor: colors.secondaryContainer },
            ]}>
            <Text
              style={[
                styles.badgeText,
                { color: colors.onSecondaryContainer },
              ]}>
              Outdoor
            </Text>
          </View>
        ) : null}
      </View>

      <Text style={[styles.title, { color: colors.text }]}>{exercise.name}</Text>
      {exercise.guide.muscles ? (
        <Text style={[styles.meta, { color: colors.text }]}>
          Otot utama: {exercise.guide.muscles}
        </Text>
      ) : null}
      {exercise.cue ? (
        <Text
          style={[styles.cue, { color: colors.textSecondary }]}
          numberOfLines={2}>
          {exercise.cue}
        </Text>
      ) : null}

      <AppButton
        label={selected ? 'Gerakan Dipilih' : 'Pilih Gerakan'}
        variant={selected ? 'primary' : 'outline'}
        icon={selected ? 'check' : 'dumbbell'}
        loading={loading}
        disabled={loading}
        onPress={() => onSelect(exercise)}
      />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
    borderRadius: radius.full,
  },
  badgeText: {
    ...typography.caption,
    fontWeight: '600',
  },
  title: {
    ...typography.subtitle,
  },
  meta: {
    ...typography.caption,
    fontWeight: '600',
  },
  cue: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
});
