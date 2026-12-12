import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing, typography, useAppTheme } from '@/theme';
import type { RuasIncidentType, RuasSeverity, RuasStudyCase } from '@/types';
import { AppButton } from './AppButton';
import { AppCard } from './AppCard';

const TYPE_LABEL: Record<RuasIncidentType, string> = {
  flood: 'Banjir',
  traffic: 'Kemacetan',
  obstacle: 'Hambatan',
};

const SEVERITY_LABEL: Record<RuasSeverity, string> = {
  low: 'Ringan',
  medium: 'Sedang',
  high: 'Berat',
};

interface RuasCaseCardProps {
  studyCase: RuasStudyCase;
  selected?: boolean;
  onSelect: (studyCase: RuasStudyCase) => void;
}

export function RuasCaseCard({
  studyCase,
  selected = false,
  onSelect,
}: RuasCaseCardProps) {
  const { colors } = useAppTheme();
  const typeLabel = studyCase.incidentType
    ? TYPE_LABEL[studyCase.incidentType]
    : 'Sertifikasi RUAS';
  const severityLabel = studyCase.severity
    ? SEVERITY_LABEL[studyCase.severity]
    : null;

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
          style={[
            styles.badge,
            {
              backgroundColor: studyCase.isCertificationPreset
                ? colors.primaryContainer
                : colors.secondaryContainer,
            },
          ]}>
          <Text
            style={[
              styles.badgeText,
              {
                color: studyCase.isCertificationPreset
                  ? colors.onPrimaryContainer
                  : colors.onSecondaryContainer,
              },
            ]}>
            {typeLabel}
          </Text>
        </View>

        {severityLabel ? (
          <View
            style={[styles.badge, { backgroundColor: colors.surfaceVariant }]}>
            <Text style={[styles.badgeText, { color: colors.textSecondary }]}>
              Keparahan {severityLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <Text style={[styles.title, { color: colors.text }]}>
        {studyCase.title}
      </Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {studyCase.subtitle}
      </Text>

      <AppButton
        label={selected ? 'Topik Dipilih' : 'Gunakan Topik'}
        variant={selected ? 'primary' : 'outline'}
        icon={selected ? 'check' : 'lightning-bolt-outline'}
        onPress={() => onSelect(studyCase)}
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
  subtitle: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
});
