import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';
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
  const sportLabel = SPORT_LABEL[exercise.sport.toLowerCase()] ?? exercise.sport;
  const levelLabel = LEVEL_LABEL[exercise.level] ?? exercise.level;
  const isOutdoor =
    exercise.sport === 'running' || exercise.locations.includes('outdoor');

  return (
    <AppCard style={[styles.card, selected && styles.cardSelected]}>
      <View style={styles.badgeRow}>
        <View style={[styles.badge, styles.badgePrimary]}>
          <Text style={[styles.badgeText, styles.badgeTextPrimary]}>
            {sportLabel}
          </Text>
        </View>
        <View style={[styles.badge, styles.badgeNeutral]}>
          <Text style={[styles.badgeText, styles.badgeTextNeutral]}>
            {levelLabel}
          </Text>
        </View>
        {isOutdoor ? (
          <View style={[styles.badge, styles.badgeSecondary]}>
            <Text style={[styles.badgeText, styles.badgeTextSecondary]}>
              Outdoor
            </Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.title}>{exercise.name}</Text>
      {exercise.guide.muscles ? (
        <Text style={styles.meta}>Otot utama: {exercise.guide.muscles}</Text>
      ) : null}
      {exercise.cue ? (
        <Text style={styles.cue} numberOfLines={2}>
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
  cardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryContainer,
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
  badgePrimary: {
    backgroundColor: colors.primaryContainer,
  },
  badgeSecondary: {
    backgroundColor: colors.secondaryContainer,
  },
  badgeNeutral: {
    backgroundColor: colors.surfaceVariant,
  },
  badgeText: {
    ...typography.caption,
    fontWeight: '600',
  },
  badgeTextPrimary: {
    color: colors.onPrimaryContainer,
  },
  badgeTextSecondary: {
    color: colors.onSecondaryContainer,
  },
  badgeTextNeutral: {
    color: colors.textSecondary,
  },
  title: {
    ...typography.subtitle,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.text,
    fontWeight: '600',
  },
  cue: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
});
