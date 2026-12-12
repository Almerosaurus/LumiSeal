import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { layout, radius, spacing, typography, useAppTheme } from '@/theme';

interface ScoreBarProps {
  label: string;
  score: number;
  icon?: string;
}

export function ScoreBar({ label, score, icon }: ScoreBarProps) {
  const { colors } = useAppTheme();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const fillColor =
    clamped >= 75
      ? colors.success
      : clamped >= 50
        ? colors.primary
        : colors.warning;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.labelRow}>
          {icon ? (
            <MaterialCommunityIcons
              name={icon as never}
              size={16}
              color={fillColor}
            />
          ) : null}
          <Text style={[styles.label, { color: colors.textSecondary }]}>
            {label}
          </Text>
        </View>
        <View
          style={[
            styles.scorePill,
            { backgroundColor: colors.surfaceVariant },
          ]}>
          <Text style={[styles.score, { color: colors.text }]}>
            {clamped}/100
          </Text>
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceVariant }]}>
        <View
          style={[
            styles.fill,
            { width: `${clamped}%`, backgroundColor: fillColor },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    flex: 1,
  },
  scorePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  score: {
    ...typography.label,
    fontSize: 12,
  },
  track: {
    height: layout.progressBarHeight,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.full,
  },
});
