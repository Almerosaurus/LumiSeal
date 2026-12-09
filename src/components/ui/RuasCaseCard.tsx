import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';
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
  const typeLabel = studyCase.incidentType
    ? TYPE_LABEL[studyCase.incidentType]
    : 'Sertifikasi RUAS';
  const severityLabel = studyCase.severity
    ? SEVERITY_LABEL[studyCase.severity]
    : null;

  return (
    <AppCard style={[styles.card, selected && styles.cardSelected]}>
      <View style={styles.badgeRow}>
        <View
          style={[
            styles.badge,
            studyCase.isCertificationPreset
              ? styles.badgePrimary
              : styles.badgeSecondary,
          ]}>
          <Text
            style={[
              styles.badgeText,
              studyCase.isCertificationPreset
                ? styles.badgeTextPrimary
                : styles.badgeTextSecondary,
            ]}>
            {typeLabel}
          </Text>
        </View>

        {severityLabel ? (
          <View style={[styles.badge, styles.badgeNeutral]}>
            <Text style={[styles.badgeText, styles.badgeTextNeutral]}>
              Keparahan {severityLabel}
            </Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.title}>{studyCase.title}</Text>
      <Text style={styles.subtitle}>{studyCase.subtitle}</Text>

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
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
});
